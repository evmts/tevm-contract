import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createEVM } from '@ethereumjs/evm'
import { createAddressFromString } from '@ethereumjs/util'
import { createContract, ERC20, ErrorContract, SimpleContract } from '@tevm/contract'
import {
	createPublicClient,
	custom,
	decodeErrorResult,
	decodeEventLog,
	decodeFunctionResult,
	encodeDeployData,
	encodeEventTopics,
	encodeFunctionData,
	getAddress,
	hexToBytes,
	toFunctionSelector,
	toHex,
} from 'viem'

const require = createRequire(import.meta.url)

async function deploy(evm, deployment) {
	const result = await evm.runCall({ data: hexToBytes(encodeDeployData(deployment)), gasLimit: 2_000_000n })
	assert.equal(result.execResult.exceptionError, undefined)
	assert.ok(result.createdAddress)
	return getAddress(result.createdAddress.toString())
}

function execute(evm, action) {
	return evm.runCall({
		to: createAddressFromString(action.to),
		data: hexToBytes(encodeFunctionData(action)),
		gasLimit: 200_000n,
	})
}

test('the guide counter encodes constructor arguments only in deployment input', async () => {
	const Counter = createContract({
		name: 'Counter',
		humanReadableAbi: [
			'constructor(uint256 initialValue)',
			'function get() view returns (uint256)',
			'function set(uint256 newValue)',
		],
		bytecode: SimpleContract.bytecode,
		deployedBytecode: SimpleContract.deployedBytecode,
	})
	const deployment = Counter.deploy(42n)
	assert.equal(encodeDeployData(deployment), encodeDeployData(SimpleContract.deploy(42n)))
	const evm = await createEVM()
	const bound = Counter.withAddress(await deploy(evm, deployment))
	const read = bound.read.get()
	const initial = await execute(evm, read)
	assert.equal(initial.execResult.exceptionError, undefined)
	assert.equal(decodeFunctionResult({ ...read, data: toHex(initial.execResult.returnValue) }), 42n)
	const local = Counter.withCode(SimpleContract.deployedBytecode)
	assert.equal(local.read.get().code, SimpleContract.deployedBytecode)
	assert.equal(local.write.set(7n).code, SimpleContract.deployedBytecode)
	assert.equal(Counter.read.get().code, undefined)
})

test('the ESM entry deploys a counter, reads and writes storage, and decodes its log', async () => {
	const evm = await createEVM()
	const counter = SimpleContract.withAddress(await deploy(evm, SimpleContract.deploy(42n)))
	const read = counter.read.get()
	const initial = await execute(evm, read)
	assert.equal(initial.execResult.exceptionError, undefined)
	assert.equal(decodeFunctionResult({ ...read, data: toHex(initial.execResult.returnValue) }), 42n)

	const write = await execute(evm, counter.write.set(100n))
	assert.equal(write.execResult.exceptionError, undefined)
	assert.equal(write.execResult.logs?.length, 1)
	const [address, topics, data] = write.execResult.logs[0]
	const filter = counter.events.ValueSet({ fromBlock: 'latest' })
	assert.equal(getAddress(toHex(address)), filter.address)
	assert.deepEqual(
		topics.map((topic) => toHex(topic)),
		encodeEventTopics(filter),
	)
	assert.deepEqual(
		decodeEventLog({ abi: filter.abi, data: toHex(data), topics: topics.map((topic) => toHex(topic)) }),
		{
			eventName: filter.eventName,
			args: { newValue: 100n },
		},
	)

	const updated = await execute(evm, read)
	assert.equal(updated.execResult.exceptionError, undefined)
	assert.equal(decodeFunctionResult({ ...read, data: toHex(updated.execResult.returnValue) }), 100n)
})

test('the CommonJS entry decodes a custom error from a real revert', async () => {
	const { ErrorContract: commonJsErrorContract } = require('@tevm/contract')
	assert.deepEqual(commonJsErrorContract.abi, ErrorContract.abi)
	const evm = await createEVM()
	const contract = commonJsErrorContract.withAddress(await deploy(evm, commonJsErrorContract.deploy()))
	const action = contract.write.revertWithCustomErrorSingleParam()
	const { execResult } = await execute(evm, action)
	assert.equal(execResult.exceptionError?.error, 'revert')
	const decoded = decodeErrorResult({ abi: action.abi, data: toHex(execResult.returnValue) })
	assert.equal(decoded.errorName, 'ErrorWithSingleParam')
	assert.deepEqual(decoded.args, [100n])
})

test('a signature key sends the chosen overload to the EVM', async () => {
	// The runtime returns the first word of its calldata, which starts with the selector.
	const Echo = createContract({
		humanReadableAbi: [
			'function quote(uint256) view returns (bytes32)',
			'function quote(int256) view returns (bytes32)',
		],
		bytecode: '0x600b600c600039600b6000f360003560005260206000f3',
	})
	const evm = await createEVM()
	const echo = Echo.withAddress(await deploy(evm, Echo.deploy()))
	assert.throws(() => encodeFunctionData(echo.read.quote(5n)), { name: 'AbiItemAmbiguityError' })
	for (const signature of ['quote(uint256)', 'quote(int256)']) {
		const action = echo.read[signature](5n)
		const { execResult } = await execute(evm, action)
		assert.equal(execResult.exceptionError, undefined)
		const word = decodeFunctionResult({ ...action, data: toHex(execResult.returnValue) })
		assert.equal(word.slice(0, 10), toFunctionSelector(signature))
	}
})

async function emitFromTwoContracts(contract) {
	const evm = await createEVM()
	const addresses = []
	const logs = []
	for (const value of [11n, 22n]) {
		const counter = contract.withAddress(await deploy(evm, contract.deploy(0n)))
		const { execResult } = await execute(evm, counter.write.set(value))
		assert.equal(execResult.exceptionError, undefined)
		assert.equal(execResult.logs?.length, 1)
		const [address, topics, data] = execResult.logs[0]
		addresses.push(counter.address)
		logs.push({
			address: toHex(address),
			topics: topics.map((topic) => toHex(topic)),
			data: toHex(data),
			blockHash: toHex(1, { size: 32 }),
			blockNumber: '0x1',
			transactionHash: toHex(value, { size: 32 }),
			transactionIndex: toHex(logs.length),
			logIndex: toHex(logs.length),
			removed: false,
		})
	}
	assert.notEqual(addresses[0], addresses[1])

	// In-memory eth_getLogs: an absent or undefined address matches every contract.
	const requests = []
	const client = createPublicClient({
		transport: custom(
			{
				async request({ method, params: [filter] }) {
					assert.equal(method, 'eth_getLogs')
					requests.push(filter)
					return logs.filter(
						(log) =>
							(filter.address === undefined ||
								[filter.address].flat().some((item) => getAddress(item) === getAddress(log.address))) &&
							filter.topics.every((topic, i) => topic === null || [topic].flat().includes(log.topics[i])),
					)
				},
			},
			{ retryCount: 0 },
		),
	})
	const query = async (filter) =>
		(await client.getContractEvents(filter)).map((log) => [getAddress(log.address), log.args.newValue])

	return { addresses, query, requests }
}

for (const [format, contract] of [
	['ESM', SimpleContract],
	['CommonJS', require('@tevm/contract').SimpleContract],
]) {
	test(`${format}: event filters select one or all emitters as requested`, async () => {
		const {
			addresses: [first, second],
			query,
		} = await emitFromTwoContracts(contract)
		const range = { fromBlock: 'earliest', toBlock: 'latest' }
		const unbound = contract.events.ValueSet(range)

		assert.deepEqual(await query(unbound), [
			[first, 11n],
			[second, 22n],
		])
		assert.deepEqual(await query({ ...unbound, address: first }), [[first, 11n]])
		assert.deepEqual(await query({ address: first, ...contract.withAddress(second).events.ValueSet(range) }), [
			[second, 22n],
		])
	})

	test(`${format}: spreading an unbound event filter preserves the caller's address`, async () => {
		const {
			addresses: [first],
			query,
			requests,
		} = await emitFromTwoContracts(contract)
		const unbound = contract.events.ValueSet({ fromBlock: 'earliest', toBlock: 'latest' })

		const events = await query({ address: first, ...unbound })

		// With an own `address: undefined`, this also returns the second contract's 22n event.
		assert.deepEqual(events, [[first, 11n]])
		assert.equal(requests[0].address, first)
	})

	test(`${format}: queries retain the explicit address list even when it excludes all emitters`, async () => {
		const {
			addresses: [first],
			query,
		} = await emitFromTwoContracts(contract)
		const other = '0x1111111111111111111111111111111111111111'
		const filter = contract.events.ValueSet()
		assert.deepEqual(await query({ address: [other], ...filter }), [])
		assert.deepEqual(await query({ address: [first, other], ...filter }), [[first, 11n]])
	})

	test(`${format}: viem sends the event topic and indexed argument with an explicit target`, async () => {
		const {
			addresses: [first, second],
			requests,
			query,
		} = await emitFromTwoContracts(contract)
		const token = format === 'ESM' ? ERC20 : require('@tevm/contract').ERC20
		const filter = token.events.Transfer({ args: { from: second }, fromBlock: 0n, toBlock: 3n, strict: true })
		assert.deepEqual(await query({ address: first, ...filter }), [])
		assert.deepEqual(requests[0].topics, encodeEventTopics(filter))
		assert.equal(requests[0].address, first)
		assert.equal(requests[0].fromBlock, '0x0')
		assert.equal(requests[0].toBlock, '0x3')
	})
}

async function readCounter(evm, action) {
	const { execResult } = await execute(evm, action)
	assert.equal(execResult.exceptionError, undefined)
	return decodeFunctionResult({ ...action, data: toHex(execResult.returnValue) })
}

test('rebinding keeps previously prepared calls pointed at their original deployment', async () => {
	const evm = await createEVM()
	const left = SimpleContract.withAddress(await deploy(evm, SimpleContract.deploy(7n)))
	const pending = left.write.set(13n)
	const right = left.withAddress(await deploy(evm, left.deploy(11n)))
	assert.notEqual(left.address, right.address)
	const { execResult } = await execute(evm, pending)
	assert.equal(execResult.exceptionError, undefined)
	assert.equal(getAddress(toHex(execResult.logs[0][0])), left.address)
	assert.equal(await readCounter(evm, right.read.get()), 11n)
	assert.equal(await readCounter(evm, left.read.get()), 13n)
})

test('CommonJS writes are readable and their logs decodable through an independently built ESM ABI', async () => {
	const evm = await createEVM()
	const cjs = require('@tevm/contract').SimpleContract
	const value = 2n ** 256n - 1n
	const writer = cjs.withAddress(await deploy(evm, cjs.deploy(0n)))
	const reader = createContract({
		address: writer.address,
		humanReadableAbi: ['function get() view returns (uint256)', 'event ValueSet(uint256 newValue)'],
	})
	const { execResult } = await execute(evm, writer.write.set(value))
	assert.equal(execResult.exceptionError, undefined)
	const [, topics, data] = execResult.logs[0]
	const filter = reader.events.ValueSet()
	const decoded = decodeEventLog({ abi: filter.abi, data: toHex(data), topics: topics.map((topic) => toHex(topic)) })
	assert.deepEqual(decoded.args, { newValue: value })
	assert.equal(await readCounter(evm, reader.read.get()), value)
})

test('a static execution of a write action leaves storage and logs unchanged', async () => {
	const evm = await createEVM()
	const counter = SimpleContract.withAddress(await deploy(evm, SimpleContract.deploy(91n)))
	const action = counter.write.set(3n)
	const { execResult } = await evm.runCall({
		to: createAddressFromString(action.to),
		data: hexToBytes(encodeFunctionData(action)),
		isStatic: true,
		gasLimit: 200_000n,
	})
	assert.ok(execResult.exceptionError)
	assert.equal(execResult.logs?.length ?? 0, 0)
	assert.equal(await readCounter(evm, counter.read.get()), 91n)
	assert.equal((await execute(evm, action)).execResult.exceptionError, undefined)
	assert.equal(await readCounter(evm, counter.read.get()), 3n)
})

test('a local code override executes against bound storage without replacing deployed code', async () => {
	const evm = await createEVM()
	const counter = SimpleContract.withAddress(await deploy(evm, SimpleContract.deploy(9n)))
	// Return slot zero plus one, without storing it.
	const local = counter.withCode('0x60005460010160005260206000f3').read.get()
	const { execResult } = await evm.runCall({
		to: createAddressFromString(local.to),
		data: hexToBytes(encodeFunctionData(local)),
		code: hexToBytes(local.code),
		gasLimit: 200_000n,
	})
	assert.equal(execResult.exceptionError, undefined)
	assert.equal(decodeFunctionResult({ ...local, data: toHex(execResult.returnValue) }), 10n)
	assert.equal(await readCounter(evm, counter.read.get()), 9n)
})

test('a minimal consumer ABI decodes a packaged contract revert without bundling all of its errors', async () => {
	const evm = await createEVM()
	const minimal = createContract({
		address: await deploy(evm, ErrorContract.deploy()),
		humanReadableAbi: ['function revertWithCustomErrorSingleParam()', 'error ErrorWithSingleParam(uint256 code)'],
	})
	const action = minimal.write.revertWithCustomErrorSingleParam()
	const { execResult } = await execute(evm, action)
	assert.equal(execResult.exceptionError?.error, 'revert')
	const decoded = decodeErrorResult({ abi: action.abi, data: toHex(execResult.returnValue) })
	assert.deepEqual(decoded.args, [100n])
	assert.equal(decoded.errorName, 'ErrorWithSingleParam')
})

test('mutating a previously exported filter cannot corrupt a fresh query against real logs', async () => {
	const { query, addresses } = await emitFromTwoContracts(SimpleContract)
	const bound = SimpleContract.withAddress(addresses[1])
	const filter = bound.events.ValueSet()
	filter.abi.length = 0
	filter.humanReadableAbi.length = 0
	filter.address = addresses[0]
	assert.deepEqual(await query(bound.events.ValueSet({ strict: true })), [[addresses[1], 22n]])
})
