import { createEVM, type EVM } from '@ethereumjs/evm'
import { createAccount, createAddressFromString } from '@ethereumjs/util'
import {
	type Abi,
	type Address,
	decodeErrorResult,
	decodeEventLog,
	decodeFunctionResult,
	encodeAbiParameters,
	encodeDeployData,
	encodeFunctionData,
	getAddress,
	type Hex,
	hexToBytes,
	keccak256,
	numberToHex,
	toHex,
	zeroAddress,
} from 'viem'
import { beforeEach, describe, expect, it } from 'vitest'
import { AdvancedContract, ERC20, ERC721, ErrorContract, SimpleContract } from '../index.js'
import { MathHelper } from './AdvancedContract.s.sol.js'

// The compiled bytecode is the oracle here: a signature, return type, event or error that
// drifts from it stops dispatching or decoding, which ABI-only assertions cannot detect.

const owner = getAddress(`0x${'a1'.repeat(20)}`)
const operator = getAddress(`0x${'b2'.repeat(20)}`)
const recipient = getAddress(`0x${'c3'.repeat(20)}`)

type Deployment = { abi: Abi; bytecode: Hex; args?: readonly unknown[] | undefined }
type Action = { abi: Abi; functionName: string; to: Address; args?: readonly unknown[] }

let evm: EVM
beforeEach(async () => {
	evm = await createEVM()
})

async function deploy(deployment: Deployment) {
	const { createdAddress, execResult } = await evm.runCall({
		data: hexToBytes(encodeDeployData(deployment as Parameters<typeof encodeDeployData>[0])),
		gasLimit: 10_000_000n,
	})
	expect(execResult.exceptionError).toBeUndefined()
	return getAddress(createdAddress!.toString())
}

async function run(action: Action, caller: Address = owner) {
	const { execResult } = await evm.runCall({
		caller: createAddressFromString(caller),
		to: createAddressFromString(action.to),
		data: hexToBytes(encodeFunctionData(action)),
		gasLimit: 1_000_000n,
	})
	return { ...execResult, data: toHex(execResult.returnValue) }
}

/** Runs an action that must succeed, decoding its result and logs only with the ABI the action carries. */
async function call(action: Action, events: Abi = [], caller?: Address) {
	const { exceptionError, data, logs = [] } = await run(action, caller)
	expect(exceptionError, action.functionName).toBeUndefined()
	return {
		result: decodeFunctionResult({ ...action, data }),
		logs: logs.map(([address, topics, logData]) => ({
			address: getAddress(toHex(address)),
			...decodeEventLog({
				abi: events,
				topics: topics.map((topic) => toHex(topic)) as [Hex, ...Hex[]],
				data: toHex(logData),
				strict: true,
			}),
		})),
	}
}
const read = async (action: Action) => (await call(action)).result

async function revert(action: Action, caller?: Address) {
	const { exceptionError, data } = await run(action, caller)
	expect(exceptionError?.error, action.functionName).toBe('revert')
	const { errorName, args } = decodeErrorResult({ abi: action.abi, data })
	return [errorName, args]
}

/** Neither token exposes a mint, so balances are seeded in the OpenZeppelin v5 mapping slots. */
async function seed(token: Address, slot: bigint, key: Address | bigint, value: Address | bigint) {
	const word = encodeAbiParameters([{ type: 'uint256' }, { type: 'uint256' }], [BigInt(key), slot])
	await evm.stateManager.putStorage(
		createAddressFromString(token),
		hexToBytes(keccak256(word)),
		hexToBytes(numberToHex(BigInt(value), { size: 32 })),
	)
}

describe('prebuilt contracts executed in an EVM', () => {
	it.each([
		['SimpleContract', SimpleContract, SimpleContract.deploy(1n)],
		['ERC20', ERC20, ERC20.deploy('Token', 'TKN')],
		['ERC721', ERC721, ERC721.deploy('Collectible', 'NFT')],
		['AdvancedContract', AdvancedContract, AdvancedContract.deploy(1n, true, 'hello', owner)],
		['ErrorContract', ErrorContract, ErrorContract.deploy()],
	] as const)('%s creation bytecode returns its published deployedBytecode', async (_, contract, deployment) => {
		const address = await deploy(deployment)
		expect(toHex(await evm.stateManager.getCode(createAddressFromString(address)))).toBe(contract.deployedBytecode)
	})

	it('runs deployedBytecode seeded into an account without a constructor', async () => {
		const target = createAddressFromString(recipient)
		await evm.stateManager.putAccount(target, createAccount({}))
		await evm.stateManager.putCode(target, hexToBytes(SimpleContract.deployedBytecode))
		const counter = SimpleContract.withAddress(recipient)
		expect(await read(counter.read.get())).toBe(0n)
		await call(counter.write.set(7n), counter.events.ValueSet.abi)
		expect(await read(counter.read.get())).toBe(7n)
	})
})

describe('ERC20 execution', () => {
	let token: ReturnType<typeof ERC20.withAddress<Address>>
	beforeEach(async () => {
		token = ERC20.withAddress(await deploy(ERC20.deploy('My Token', 'MTK')))
	})

	it('reads constructor metadata and an empty initial supply', async () => {
		expect(await read(token.read.name())).toBe('My Token')
		expect(await read(token.read.symbol())).toBe('MTK')
		expect(await read(token.read.decimals())).toBe(18)
		expect(await read(token.read.totalSupply())).toBe(0n)
		expect(await read(token.read.balanceOf(owner))).toBe(0n)
	})

	it('moves balances and allowances in the declared argument order and emits decodable events', async () => {
		await seed(token.address, 0n, owner, 100n)

		expect(await call(token.write.transfer(recipient, 30n), token.events.Transfer.abi)).toEqual({
			result: true,
			logs: [{ address: token.address, eventName: 'Transfer', args: { from: owner, to: recipient, value: 30n } }],
		})
		expect(await call(token.write.approve(operator, 50n), token.events.Approval.abi)).toEqual({
			result: true,
			logs: [{ address: token.address, eventName: 'Approval', args: { owner, spender: operator, value: 50n } }],
		})
		expect(await read(token.read.allowance(owner, operator))).toBe(50n)
		expect(await read(token.read.allowance(operator, owner))).toBe(0n)

		expect(
			await call(token.write.transferFrom(owner, recipient, 20n), token.events.Transfer.abi, operator),
		).toMatchObject({ result: true, logs: [{ args: { from: owner, to: recipient, value: 20n } }] })
		expect(await read(token.read.allowance(owner, operator))).toBe(30n)
		expect(await read(token.read.balanceOf(owner))).toBe(50n)
		expect(await read(token.read.balanceOf(recipient))).toBe(50n)
	})

	it('decodes every declared custom error from the failing action alone', async () => {
		await seed(token.address, 0n, owner, 5n)
		await call(token.write.approve(operator, 3n), token.events.Approval.abi)

		expect(await revert(token.write.transfer(recipient, 9n))).toEqual(['ERC20InsufficientBalance', [owner, 5n, 9n]])
		expect(await revert(token.write.transferFrom(owner, recipient, 4n), operator)).toEqual([
			'ERC20InsufficientAllowance',
			[operator, 3n, 4n],
		])
		expect(await revert(token.write.transfer(zeroAddress, 1n))).toEqual(['ERC20InvalidReceiver', [zeroAddress]])
		expect(await revert(token.write.transfer(recipient, 1n), zeroAddress)).toEqual([
			'ERC20InvalidSender',
			[zeroAddress],
		])
		expect(await revert(token.write.approve(zeroAddress, 1n))).toEqual(['ERC20InvalidSpender', [zeroAddress]])
		expect(await revert(token.write.approve(operator, 1n), zeroAddress)).toEqual([
			'ERC20InvalidApprover',
			[zeroAddress],
		])

		expect(await read(token.read.balanceOf(owner))).toBe(5n)
		expect(await read(token.read.allowance(owner, operator))).toBe(3n)
	})
})

describe('ERC721 execution', () => {
	const tokenId = 7n
	let nft: ReturnType<typeof ERC721.withAddress<Address>>
	beforeEach(async () => {
		nft = ERC721.withAddress(await deploy(ERC721.deploy('My Collection', 'NFT')))
		await seed(nft.address, 2n, tokenId, owner)
		await seed(nft.address, 3n, owner, 1n)
	})

	it('reads metadata, ownership and supported interfaces', async () => {
		expect(await read(nft.read.name())).toBe('My Collection')
		expect(await read(nft.read.symbol())).toBe('NFT')
		expect(await read(nft.read.tokenURI(tokenId))).toBe('')
		expect(await read(nft.read.ownerOf(tokenId))).toBe(owner)
		expect(await read(nft.read.balanceOf(owner))).toBe(1n)
		// ERC-721 and ERC-165 interface ids; 0xffffffff must be unsupported per ERC-165.
		expect(await read(nft.read.supportsInterface('0x80ac58cd'))).toBe(true)
		expect(await read(nft.read.supportsInterface('0x01ffc9a7'))).toBe(true)
		expect(await read(nft.read.supportsInterface('0xffffffff'))).toBe(false)
	})

	it('approves and transfers with fully indexed events', async () => {
		expect(await call(nft.write.approve(operator, tokenId), nft.events.Approval.abi)).toEqual({
			result: undefined,
			logs: [{ address: nft.address, eventName: 'Approval', args: { owner, approved: operator, tokenId } }],
		})
		expect(await read(nft.read.getApproved(tokenId))).toBe(operator)

		expect(await call(nft.write.transferFrom(owner, recipient, tokenId), nft.events.Transfer.abi, operator)).toEqual({
			result: undefined,
			logs: [{ address: nft.address, eventName: 'Transfer', args: { from: owner, to: recipient, tokenId } }],
		})
		expect(await read(nft.read.ownerOf(tokenId))).toBe(recipient)
		expect(await read(nft.read.balanceOf(owner))).toBe(0n)
		expect(await read(nft.read.balanceOf(recipient))).toBe(1n)
		expect(await read(nft.read.getApproved(tokenId))).toBe(zeroAddress)
	})

	it('dispatches both safeTransferFrom overloads under an operator approval', async () => {
		expect(await call(nft.write.setApprovalForAll(operator, true), nft.events.ApprovalForAll.abi)).toMatchObject({
			logs: [{ eventName: 'ApprovalForAll', args: { owner, operator, approved: true } }],
		})
		expect(await read(nft.read.isApprovedForAll(owner, operator))).toBe(true)
		expect(await read(nft.read.isApprovedForAll(operator, owner))).toBe(false)

		await call(nft.write.safeTransferFrom(owner, recipient, tokenId), nft.events.Transfer.abi, operator)
		expect(await read(nft.read.ownerOf(tokenId))).toBe(recipient)
		await call(nft.write.safeTransferFrom(recipient, owner, tokenId, '0x1234'), nft.events.Transfer.abi, recipient)
		expect(await read(nft.read.ownerOf(tokenId))).toBe(owner)
	})

	it('decodes custom errors from the failing action alone', async () => {
		expect(await revert(nft.read.ownerOf(404n))).toEqual(['ERC721NonexistentToken', [404n]])
		expect(await revert(nft.read.balanceOf(zeroAddress))).toEqual(['ERC721InvalidOwner', [zeroAddress]])
		expect(await revert(nft.write.transferFrom(owner, recipient, tokenId), operator)).toEqual([
			'ERC721InsufficientApproval',
			[operator, tokenId],
		])
		expect(await revert(nft.write.transferFrom(recipient, operator, tokenId))).toEqual([
			'ERC721IncorrectOwner',
			[recipient, tokenId, owner],
		])
		expect(await revert(nft.write.transferFrom(owner, zeroAddress, tokenId))).toEqual([
			'ERC721InvalidReceiver',
			[zeroAddress],
		])
		// A contract without onERC721Received must be refused by the safe variant.
		expect(await revert(nft.write.safeTransferFrom(owner, nft.address, tokenId))).toEqual([
			'ERC721InvalidReceiver',
			[nft.address],
		])
		expect(await revert(nft.write.approve(recipient, tokenId), operator)).toEqual(['ERC721InvalidApprover', [operator]])
		expect(await revert(nft.write.setApprovalForAll(zeroAddress, true))).toEqual([
			'ERC721InvalidOperator',
			[zeroAddress],
		])
		expect(await read(nft.read.ownerOf(tokenId))).toBe(owner)
	})
})

describe('AdvancedContract execution', () => {
	let advanced: ReturnType<typeof AdvancedContract.withAddress<Address>>
	beforeEach(async () => {
		advanced = AdvancedContract.withAddress(await deploy(AdvancedContract.deploy(5n, true, 'hello', owner)))
	})

	it('initializes every storage type and round-trips each setter with its event', async () => {
		const { read: reads, write, events } = advanced
		expect(await read(reads.getAllValues())).toEqual([5n, true, 'hello', owner])

		const long = 'a string longer than thirty-two bytes 🚀'
		for (const [setter, event, getter, value] of [
			[write.setNumber(9n), events.NumberSet, reads.getNumber(), 9n],
			[write.setBool(false), events.BoolSet, reads.getBool(), false],
			[write.setString(long), events.StringSet, reads.getString(), long],
			[write.setAddress(recipient), events.AddressSet, reads.getAddress(), recipient],
		] as const) {
			expect((await call(setter, event.abi)).logs).toEqual([
				{ address: advanced.address, eventName: event.eventName, args: { newValue: value } },
			])
			expect(await read(getter)).toBe(value)
		}
		expect(await read(reads.getAllValues())).toEqual([9n, false, long, recipient])

		// The compiled batch setter reports each field and then the whole record.
		const { logs } = await call(write.setAllValues(1n, true, '', operator), advanced.abi)
		expect(logs).toHaveLength(5)
		expect(Object.fromEntries(logs.map(({ eventName, args }) => [eventName, args]))).toEqual({
			NumberSet: { newValue: 1n },
			BoolSet: { newValue: true },
			StringSet: { newValue: '' },
			AddressSet: { newValue: operator },
			AllValuesSet: { number: 1n, boolean: true, str: '', addr: operator },
		})
		expect(await read(reads.getAllValues())).toEqual([1n, true, '', operator])
	})

	it('uses helper storage for the external call and its own storage for the delegatecall', async () => {
		const helper = await read(advanced.read.mathHelperAddress())
		const abi = [...advanced.abi, ...MathHelper.abi]

		// The helper multiplies by its slot 0 (2); under delegatecall slot 0 is this contract's number (5).
		expect(await call(advanced.write.callMathHelper(21n), abi)).toEqual({
			result: 42n,
			logs: [
				{ address: helper, eventName: 'Calculated', args: { input: 21n, result: 42n } },
				{ address: advanced.address, eventName: 'ExternalCallResult', args: { result: 42n } },
			],
		})
		expect(await call(advanced.write.delegateCallMathHelper(21n), abi)).toEqual({
			result: 105n,
			logs: [
				{ address: advanced.address, eventName: 'Calculated', args: { input: 21n, result: 105n } },
				{ address: advanced.address, eventName: 'DelegateCallResult', args: { result: 105n } },
			],
		})
	})

	it('calls a replacement helper after setMathHelperAddress', async () => {
		const helper = MathHelper.withAddress(await deploy(MathHelper.deploy()))
		expect(await read(helper.read.add(2n, 3n))).toBe(5n)
		expect(await read(helper.read.multiplier())).toBe(2n)
		await call(helper.write.setMultiplier(10n))
		expect(await read(helper.read.multiplier())).toBe(10n)

		await call(advanced.write.setMathHelperAddress(helper.address), advanced.abi)
		expect(await read(advanced.read.mathHelperAddress())).toBe(helper.address)
		const { result } = await call(advanced.write.callMathHelper(21n), [...advanced.abi, ...MathHelper.abi])
		expect(result).toBe(210n)
	})
})

describe('ErrorContract execution', () => {
	let errors: ReturnType<typeof ErrorContract.withAddress<Address>>
	beforeEach(async () => {
		errors = ErrorContract.withAddress(await deploy(ErrorContract.deploy()))
	})

	it('decodes custom errors, string reverts and Solidity panics', async () => {
		const { write } = errors
		expect(await revert(write.revertWithCustomErrorSingleParam())).toEqual(['ErrorWithSingleParam', [100n]])
		expect(await revert(write.revertWithCustomErrorMultipleParams())).toEqual([
			'ErrorWithMultipleParams',
			['Something went wrong', keccak256(toHex('test')), [numberToHex(1, { size: 20 }), numberToHex(2, { size: 20 })]],
		])
		expect(await revert(write.revertWithStringError())).toEqual(['Error', ['This is a string error message']])
		expect(await revert(write.revertWithRequireAndMessage())).toEqual(['Error', ['Require failed with message']])
		expect(await revert(write.revertWithSimpleCustomError())).toEqual(['SimpleError', undefined])
		// Panic codes are fixed by the Solidity ABI specification.
		expect(await revert(write.panicWithAssertFailure())).toEqual(['Panic', [0x01n]])
		expect(await revert(write.panicWithArithmeticOverflow())).toEqual(['Panic', [0x11n]])
		expect(await revert(write.panicWithDivisionByZero())).toEqual(['Panic', [0x12n]])
		expect(await revert(write.panicWithArrayOutOfBounds())).toEqual(['Panic', [0x32n]])
	})

	it('distinguishes bare reverts from out-of-gas and invalid-opcode halts', async () => {
		const { write } = errors
		for (const [action, error] of [
			[write.revertWithRequireNoMessage(), 'revert'],
			[write.revertWithoutMessage(), 'revert'],
			[write.errorOutOfGas(), 'out of gas'],
			[write.errorWithInvalidOpcode(), 'invalid opcode'],
		] as const) {
			const { exceptionError, data } = await run(action)
			expect([exceptionError?.error, data], action.functionName).toEqual([error, '0x'])
		}
	})
})
