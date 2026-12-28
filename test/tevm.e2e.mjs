import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { Socket } from 'node:net'
import { after, describe, test } from 'node:test'
import { createContract, ErrorContract, SimpleContract } from '@tevm/contract'
import { decodeErrorResult, encodeEventTopics, parseAbi } from 'viem'

const fixture = new URL('./tevm/', import.meta.url)
if (!existsSync(new URL('dist/manifest.json', fixture))) {
	throw new Error('Bundle the pinned TEVM source first. See "TEVM integration" in README.md.')
}
const readJson = (path) => JSON.parse(readFileSync(new URL(path, fixture), 'utf8'))
const require = createRequire(new URL('package.json', fixture))
const { createMemoryClient } = await import(new URL('dist/memory-client.mjs', fixture))
const { createContract: createTevmCopyContract } = await import(new URL('dist/tevm-contract-copy.mjs', fixture))
const { createContract: createRcContract } = require('contract-rc')

// Every case is local. Fail loudly if JavaScript tries to reach a network.
const refuse = () => {
	throw new Error('Network access is disabled in this suite')
}
globalThis.fetch = refuse
Socket.prototype.connect = refuse

const wasm = readFileSync(require.resolve('@evmts/zevm/zevm.wasm'))
const engines = { native: {}, wasm: { wasm } }
const clients = []
after(() => Promise.all(clients.map((client) => client.tevmClose())))

async function createClient(options = {}) {
	const client = createMemoryClient(options)
	clients.push(client)
	await client.tevmReady()
	return client
}

/** Mine one action at a fixed time. Without a fixed timestamp, block hashes and state roots vary by run. */
async function mine(client, timestamp, submit) {
	await client.setNextBlockTimestamp({ timestamp })
	return submit()
}

const digest = (value) =>
	createHash('sha256')
		.update(JSON.stringify(value, (_, item) => (typeof item === 'bigint' ? `${item}n` : item)))
		.digest('hex')

/** Run a counter through every action kind and return everything a consumer can observe. */
async function runCounter(options, initialValue = 42n) {
	const client = await createClient(options)
	const deployed = await mine(client, 4_000_000_000n, () => client.tevmDeploy(SimpleContract.deploy(initialValue)))
	const counter = SimpleContract.withAddress(deployed.createdAddress)
	const initial = await client.tevmContract(counter.read.get())
	const written = await mine(client, 4_000_000_012n, () =>
		client.tevmContract({ ...counter.write.set(100n), addToBlockchain: true }),
	)
	const updated = await client.tevmContract(counter.read.get())
	const events = await client.getContractEvents(counter.events.ValueSet({ fromBlock: 0n, strict: true }))
	const { hash, stateRoot } = await client.getBlock()
	return { deployed, initial, written, updated, events, hash, stateRoot }
}

// Covers transaction hashes, gas, receipts, logs, decoded values, the block hash and the state root.
const COUNTER_DIGEST = '940d84da08c1ee8ab0b4a91ea554423849b814d34ccf66a73e1127b9cb05d156'

test('the bundled TEVM source is the pinned version', () => {
	const { version, sourceDigest } = readJson('package.json').tevm
	assert.deepEqual(readJson('dist/manifest.json'), { version, sourceDigest })
})

for (const [engine, options] of Object.entries(engines)) {
	describe(`@tevm/contract actions in a TEVM memory client (${engine})`, () => {
		test('deploys, reads, writes and filters events', async () => {
			const run = await runCounter(options)
			assert.equal(run.initial.data, 42n)
			assert.equal(run.written.receipt.status, '0x1')
			assert.equal(run.updated.data, 100n)
			assert.deepEqual(
				run.events.map(({ eventName, args }) => ({ eventName, args })),
				[{ eventName: 'ValueSet', args: { newValue: 100n } }],
			)
			assert.equal(digest(run), COUNTER_DIGEST)
		})

		test('a caller-selected address restricts an unbound event query to one of two deployed contracts', async () => {
			const client = await createClient(options)
			const addresses = []
			for (const value of [11n, 22n]) {
				const { createdAddress } = await client.tevmDeploy(SimpleContract.deploy(0n))
				addresses.push(createdAddress)
				const counter = SimpleContract.withAddress(createdAddress)
				await client.tevmContract({ ...counter.write.set(value), addToBlockchain: true })
			}
			assert.notEqual(addresses[0], addresses[1])
			const filter = SimpleContract.events.ValueSet({ fromBlock: 0n, strict: true })
			const values = async (params) => (await client.getContractEvents(params)).map((log) => log.args.newValue)
			assert.deepEqual(await values(filter), [11n, 22n])
			assert.deepEqual(await values({ address: addresses[0], ...filter }), [11n])
			assert.deepEqual(await values({ address: addresses[1], ...filter }), [22n])
		})

		test('repeated runs are identical and a changed input changes the digest', async () => {
			const digests = new Set()
			for (let i = 0; i < 5; i++) digests.add(digest(await runCounter(options)))
			assert.deepEqual([...digests], [COUNTER_DIGEST])
			assert.notEqual(digest(await runCounter(options, 43n)), COUNTER_DIGEST)
		})

		test('inline runtime skips the constructor and leaves deployed code and storage intact', async () => {
			const client = await createClient(options)
			const local = SimpleContract.withCode(SimpleContract.deployedBytecode)
			assert.equal((await client.tevmContract(local.read.get())).data, 0n)
			const { createdAddress } = await client.tevmDeploy(SimpleContract.deploy(42n))
			assert.ok(createdAddress)
			const deployed = SimpleContract.withAddress(createdAddress)
			const override = deployed.withCode('0x602b5f5260205ff3')
			assert.equal((await client.tevmContract(override.read.get())).data, 43n)
			assert.equal((await client.tevmContract(deployed.read.get())).data, 42n)
		})

		test('withCode overrides the runtime for one call', async () => {
			const client = await createClient(options)
			// PUSH1 43, PUSH0, MSTORE, PUSH1 32, PUSH0, RETURN
			const action = SimpleContract.withCode('0x602b5f5260205ff3').read.get()
			assert.equal((await client.tevmContract(action)).data, 43n)
		})

		test('reverts carry data the action ABI decodes', async () => {
			const client = await createClient(options)
			const { createdAddress } = await client.tevmDeploy(ErrorContract.deploy())
			const action = ErrorContract.withAddress(createdAddress).write.revertWithCustomErrorSingleParam()
			await assert.rejects(client.tevmContract(action), (error) => {
				assert.equal(error.name, 'NativeRpcError')
				assert.equal(error.code, 3)
				const { errorName, args } = decodeErrorResult({ abi: action.abi, data: error.data })
				assert.deepEqual({ errorName, args }, { errorName: 'ErrorWithSingleParam', args: [100n] })
				return true
			})
			// A mined revert needs explicit gas. Without it, ZEVM logs IntrinsicGasExceedsLimit and TEVM reports
			// a generic internal error without a transaction hash or revert data.
			await assert.rejects(client.tevmContract({ ...action, addToBlockchain: true, gas: 100_000n }), (error) => {
				assert.match(error.message, /reverted$/)
				assert.equal(error.receipt.status, '0x0')
				assert.equal(error.receipt.transactionHash, error.txHash)
				return true
			})
			await assert.rejects(client.tevmContract({ ...action, addToBlockchain: true }), {
				name: 'NativeRpcError',
				code: -32603,
			})
		})

		test('an ABI that does not match the deployed contract is detected, unless both types fit', async () => {
			const client = await createClient(options)
			const { createdAddress: address } = await client.tevmDeploy(SimpleContract.deploy(42n))
			const get = (humanReadableAbi, name = 'get') =>
				client.tevmContract(createContract({ humanReadableAbi: [humanReadableAbi], address }).read[name]())

			await assert.rejects(client.tevmContract(SimpleContract.read.get()), /A contract address is required/)
			await assert.rejects(get('function removed() view returns (uint256)', 'removed'), { code: 3, data: '0x' })
			await assert.rejects(get('function get() view returns (string)'), { name: 'PositionOutOfBoundsError' })
			const empty = SimpleContract.withAddress(`0x${'aa'.repeat(20)}`)
			await assert.rejects(client.tevmContract(empty.read.get()), { name: 'AbiDecodingZeroDataError' })

			// One word decodes as uint256 or address, so no layer raises an error. Only comparing values catches it.
			const wrong = await get('function get() view returns (address)')
			assert.equal(wrong.data, '0x000000000000000000000000000000000000002A')
			assert.notEqual(digest(wrong), digest(await client.tevmContract(SimpleContract.withAddress(address).read.get())))
		})
	})
}

describe('contract version drift', () => {
	const address = `0x${'ee'.repeat(20)}`

	test("this package and TEVM's in-repo copy produce the same function and deploy actions", () => {
		for (const { abi, bytecode, name } of [SimpleContract, ErrorContract]) {
			const [ours, theirs] = [createContract, createTevmCopyContract].map((create) =>
				create({ name, abi, bytecode, address }),
			)
			for (const lane of ['read', 'write']) {
				assert.deepEqual(Object.keys(ours[lane]), Object.keys(theirs[lane]))
				for (const key of Object.keys(ours[lane])) assert.deepEqual(ours[lane][key](1n), theirs[lane][key](1n))
			}
			assert.deepEqual(ours.deploy(1n), theirs.deploy(1n))
		}
	})

	test('overloaded event filters return different logs until the full ABI is used', async () => {
		const abi = parseAbi(['event Ping(uint256 value)', 'event Ping(address account)', 'function fire()'])
		const emit = abi
			.slice(0, 2)
			.map((event) => `7f${encodeEventTopics({ abi: [event] })[0].slice(2)}60205fa1`)
			.join('')
		const client = await createClient()
		// Store 42, then LOG1 the same word under each Ping topic.
		await client.tevmSetAccount({ address, deployedBytecode: `0x602a5f52${emit}00` })
		const ours = createContract({ abi, address })
		const theirs = createTevmCopyContract({ abi, address })
		await client.tevmContract({ ...ours.write.fire(), addToBlockchain: true })
		const args = async (filter) => (await client.getContractEvents(filter)).map((log) => log.args)

		const value = { value: 42n }
		const account = { account: '0x000000000000000000000000000000000000002A' }
		// This package keeps the last declaration. TEVM's copy keeps both and viem selects the first.
		assert.deepEqual(await args(ours.events.Ping({ fromBlock: 0n })), [account])
		assert.deepEqual(await args(theirs.events.Ping({ fromBlock: 0n })), [value])
		for (const contract of [ours, theirs]) {
			assert.deepEqual(await args({ abi: contract.abi, address, fromBlock: 0n }), [value, account])
		}
	})

	test('1.0.0-rc.151 lets a read action call a state-changing overload and this package rejects it', async () => {
		const abi = parseAbi(['function f(uint256) view returns (uint256)', 'function f(string) returns (uint256)'])
		const client = await createClient()
		await client.tevmSetAccount({ address, deployedBytecode: '0x602b5f5260205ff3' })
		const [ours, theirs, rc] = [createContract, createTevmCopyContract, createRcContract].map((create) =>
			create({ abi, address }).read.f('state-changing'),
		)
		assert.equal((await client.tevmContract(rc)).data, 43n)
		for (const action of [ours, theirs]) {
			assert.deepEqual(
				action.abi.map((item) => item.stateMutability),
				['view'],
			)
			// Encoding fails locally: the string cannot become the view overload's uint256.
			await assert.rejects(client.tevmContract(action), { name: 'SyntaxError' })
		}
	})
})
