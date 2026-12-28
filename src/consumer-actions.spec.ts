import { type Address, type Hex, parseAbi } from '@tevm/utils'
import { decodeAbiParameters, encodeDeployData, encodeFunctionData } from 'viem'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { createContract } from './index.js'

const target = '0x0000000000000000000000000000000000000001'
const sender = '0x0000000000000000000000000000000000000002'
const payable = () =>
	createContract({
		name: 'Vault',
		humanReadableAbi: [
			'constructor(address recipient, uint256 amount)',
			'function deposit(address recipient) payable',
			'function preview(uint256 amount) view returns (bool)',
			'event Deposited(address indexed recipient, uint256 amount)',
		] as const,
		bytecode: '0x6001',
		deployedBytecode: '0x6002',
	})

describe('deployment parameters consumed by viem', () => {
	it('encodes static constructor arguments immediately after the creation bytes', () => {
		const deployment = payable().deploy(target, 2n)
		expect(encodeDeployData(deployment)).toBe(`0x6001${'0'.repeat(63)}1${'0'.repeat(63)}2`)
	})

	it('keeps a dynamic array as one constructor argument with its own ABI offset', () => {
		const batch = createContract({
			humanReadableAbi: ['constructor(uint256[] amounts)'] as const,
			bytecode: '0xabcd',
		})
		const deployment = batch.deploy([3n, 5n])
		expect(deployment.args).toEqual([[3n, 5n]])
		const words = [32, 2, 3, 5].map((n) => n.toString(16).padStart(64, '0'))
		expect(encodeDeployData(deployment)).toBe(`0xabcd${words.join('')}`)
	})

	it('preserves constructor tuple component names for object-style arguments', () => {
		const contract = createContract({
			abi: [
				{
					type: 'constructor',
					stateMutability: 'nonpayable',
					inputs: [
						{
							type: 'tuple',
							name: 'config',
							components: [
								{ name: 'recipient', type: 'address' },
								{ name: 'enabled', type: 'bool' },
							],
						},
					],
				},
			] as const,
			bytecode: '0xaa',
		})
		const config = { enabled: true, recipient: target } as const
		const deployment = contract.deploy(config)
		const tail: Hex = `0x${encodeDeployData(deployment).slice(4)}`
		expect(decodeAbiParameters(contract.abi[0].inputs, tail)).toEqual([config])
	})

	it('locates a constructor that follows other ABI entries', () => {
		const contract = createContract({
			humanReadableAbi: ['event Ready()', 'function ping()', 'constructor(bool open)'] as const,
			bytecode: '0x1234',
		})
		expect(encodeDeployData(contract.deploy(true))).toBe(`0x1234${'0'.repeat(63)}1`)
	})

	it('returns creation bytes unchanged when the constructor declares no arguments', () => {
		const contract = createContract({
			humanReadableAbi: ['constructor()', 'function read() view'] as const,
			bytecode: '0x60016002',
		})
		expect(encodeDeployData(contract.deploy())).toBe('0x60016002')
	})

	it('allows a constructor payload to be encoded independently of a preexisting address', () => {
		const root = payable()
		const { deploy } = root.withAddress(target)
		const payload = deploy(sender, 0n)
		expect(encodeDeployData(payload)).toBe(encodeDeployData(root.deploy(sender, 0n)))
		expect(payload).not.toHaveProperty('address')
	})

	it('preserves empty creation bytes as an explicit bytecode value', () => {
		const empty = createContract({ humanReadableAbi: ['function noop()'] as const, bytecode: '0x' })
		expect(empty.deploy().bytecode).toBe('0x')
		expect(encodeDeployData(empty.deploy())).toBe('0x')
	})
})

describe('consumer composition', () => {
	it('keeps transaction value and sender independent of a payable function argument', () => {
		const bound = payable().withAddress(target)
		const action = { from: sender, value: 7n, ...bound.write.deposit(sender) }
		expect(action).toMatchObject({ from: sender, value: 7n, to: target, address: target, args: [sender] })
		expect(encodeFunctionData(action)).toBe(encodeFunctionData(payable().write.deposit(sender)))
	})

	it('does not introduce deployment artifacts into call parameters', () => {
		const bound = payable().withAddress(target)
		const action = bound.read.preview(3n)
		expect(Object.keys(action).sort()).toEqual(['abi', 'address', 'args', 'functionName', 'humanReadableAbi', 'to'])
	})

	it('overrides both transport target aliases when spread over a caller-supplied target', () => {
		const defaults = { address: sender, to: sender, gas: 21000n }
		const request = { ...defaults, ...payable().withAddress(target).write.deposit(sender) }
		expect(request).toMatchObject({ address: target, to: target, gas: 21000n })
	})

	it('retains an explicit call target when the only binding is an execution override', () => {
		const local = payable().withCode('0x00')
		const request = { address: target, to: target, ...local.read.preview(1n) }
		expect(request).toMatchObject({ address: target, to: target, code: '0x00' })
	})

	it('supports extracting the address and code builders before calling them', () => {
		const { withAddress, withCode } = payable()
		const fromAddress = withAddress(target)
		const fromCode = withCode('0x99')
		expect(fromAddress.write.deposit(sender)).not.toHaveProperty('code')
		expect(fromCode.write.deposit(sender)).not.toHaveProperty('to')
		expect(fromCode.withAddress(target).write.deposit(sender)).toMatchObject({ to: target, code: '0x99' })
	})

	it('leaves an existing binding usable after a failed rebinding', () => {
		const bound = payable().withAddress(target)
		expect(() => bound.withAddress('0x123')).toThrow()
		expect(bound.write.deposit(sender).to).toBe(target)
		expect(bound.events.Deposited().address).toBe(target)
	})

	it('can serialize an address-only action without exposing helper functions or deployment data', () => {
		const action = payable().withAddress(target).write.deposit(sender)
		const serialized: unknown = JSON.parse(JSON.stringify(action))
		expect(serialized).toEqual({
			functionName: 'deposit',
			address: target,
			to: target,
			args: [sender],
			abi: parseAbi(['function deposit(address recipient) payable']),
			humanReadableAbi: ['function deposit(address recipient) payable'],
		})
	})

	it('retains literal creation and deployed code types across runtime rebinding', () => {
		const bound = payable().withCode('0x77').withAddress(target)
		expectTypeOf(bound.bytecode).toEqualTypeOf<'0x6001'>()
		expectTypeOf(bound.deployedBytecode).toEqualTypeOf<'0x6002'>()
		expectTypeOf(bound.write.deposit.code).toEqualTypeOf<Hex>()
		expectTypeOf(bound.events.Deposited.bytecode).toEqualTypeOf<'0x6001'>()
	})

	it('keeps constructor parameter types precise after both forms of binding', () => {
		const bound = payable().withAddress(target).withCode('0x77')
		expectTypeOf(bound.deploy).parameters.toEqualTypeOf<[Address, bigint]>()
		expectTypeOf<[bigint, Address]>().not.toExtend<Parameters<typeof bound.deploy>>()
	})

	it('narrows the public namespaces to eligible function and event names', () => {
		const contract = payable().withAddress(target)
		expectTypeOf<keyof typeof contract.read>().toEqualTypeOf<'preview'>()
		expectTypeOf<keyof typeof contract.write>().toEqualTypeOf<'deposit'>()
		expectTypeOf<keyof typeof contract.events>().toEqualTypeOf<'Deposited'>()
	})
})
