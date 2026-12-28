import { type Abi, type Address, encodeEventTopics, encodeFunctionData, keccak256, parseAbi, toBytes } from 'viem'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { createContract } from './createContract.js'

const from = '0x0000000000000000000000000000000000000001'
const address = '0x6B175474E89094C44Da98b954EedeAC495271d0F'

// Hash the signature text directly so the expectations do not depend on ABI parsing.
const topic = (signature: string) => keccak256(toBytes(signature))
const selector = (signature: string) => topic(signature).slice(0, 10)
const calledSelector = (action: { abi: Abi | readonly unknown[]; functionName: string; args?: unknown }) =>
	encodeFunctionData(action as Parameters<typeof encodeFunctionData>[0]).slice(0, 10)

const Vault = createContract({
	name: 'Vault',
	humanReadableAbi: [
		'error Paused()',
		'struct Order { address owner; uint256[2] range; }',
		'function quote(uint256 amount) view returns (uint256)',
		'function quote(int256 amount) view returns (int256)',
		'function submit(Order order)',
		'function submit(Order[] orders, bytes data)',
		'function owner() view returns (address)',
		'event Transfer(address indexed from, address indexed to, uint256 value)',
		'event Transfer(address indexed from, address indexed to, uint256 value, bytes data)',
		'event Paused(address account)',
	] as const,
	address,
})

describe('overloads by canonical signature', () => {
	it('selects a function overload that the arguments alone cannot', () => {
		expect(() => calledSelector(Vault.read.quote(5n))).toThrow('ambiguous')

		expect(calledSelector(Vault.read['quote(uint256)'](5n))).toBe(selector('quote(uint256)'))
		expect(calledSelector(Vault.read['quote(int256)'](5n))).toBe(selector('quote(int256)'))
	})

	it('returns the same action shape as the name, narrowed to one overload', () => {
		const action = Vault.read['quote(uint256)'](5n)
		expect(action).toEqual({
			abi: [
				{
					type: 'function',
					name: 'quote',
					stateMutability: 'view',
					inputs: [{ type: 'uint256', name: 'amount' }],
					outputs: [{ type: 'uint256' }],
				},
				{ type: 'error', name: 'Paused', inputs: [] },
			],
			humanReadableAbi: ['function quote(uint256 amount) view returns (uint256)'],
			functionName: 'quote',
			address,
			to: address,
			args: [5n],
		})
		expect(Vault.read['quote(uint256)'].abi).toEqual([action.abi[0]])
		expect(Vault.read['quote(uint256)'].functionName).toBe('quote')
	})

	it('expands tuples and tuple arrays in write signatures', () => {
		const order = { owner: from, range: [1n, 2n] } as const
		const one = 'submit((address,uint256[2]))'
		const many = 'submit((address,uint256[2])[],bytes)'
		expect(calledSelector(Vault.write[one](order))).toBe(selector(one))
		expect(calledSelector(Vault.write[many]([order], '0x'))).toBe(selector(many))
	})

	it('reaches every event overload, including the one hidden behind the name', () => {
		const plain = 'Transfer(address,address,uint256)'
		const withData = 'Transfer(address,address,uint256,bytes)'
		expect(encodeEventTopics(Vault.events[plain]({ args: { from } }))[0]).toBe(topic(plain))
		expect(encodeEventTopics(Vault.events[withData]({ args: { from } }))[0]).toBe(topic(withData))
		expect(Vault.events[plain]({ fromBlock: 'latest' })).toMatchObject({
			eventName: 'Transfer',
			fromBlock: 'latest',
			address,
			humanReadableAbi: ['event Transfer(address indexed from, address indexed to, uint256 value)'],
		})
	})

	it('keeps address and code bindings', () => {
		const other = '0x0000000000000000000000000000000000000002'
		const bound = Vault.withAddress(other).withCode('0x6000')
		expect(bound.read['quote(int256)'](1n)).toMatchObject({ to: other, address: other, code: '0x6000' })
		expect(bound.events['Transfer(address,address,uint256)']().address).toBe(other)
	})

	it('leaves names, their order and their behavior unchanged', () => {
		expect(Object.keys(Vault.read)).toEqual(['quote', 'owner'])
		expect(Object.keys(Vault.write)).toEqual(['submit'])
		expect(Object.keys(Vault.events)).toEqual(['Transfer', 'Paused'])
		expect(Object.keys({ ...Vault.read })).toEqual(['quote', 'owner'])
		expect(Vault.read.quote(5n).abi).toHaveLength(3)
		expect(encodeEventTopics(Vault.events.Transfer())[0]).toBe(topic('Transfer(address,address,uint256,bytes)'))
	})

	it('rejects signatures that are not overloads in that group', () => {
		// @ts-expect-error — `owner` is not overloaded, so its name is the only key
		expect(Vault.read['owner()']).toBeUndefined()
		// @ts-expect-error — no such overload
		expect(Vault.read['quote(uint8)']).toBeUndefined()
		// @ts-expect-error — `quote` is a read
		expect(Vault.write['quote(uint256)']).toBeUndefined()
		// @ts-expect-error — signatures are canonical, without parameter names
		expect(Vault.read['quote(uint256 amount)']).toBeUndefined()
	})

	it('does not treat a repeated declaration, or a read and a write, as overloads', () => {
		const item = parseAbi(['function get(uint8) view returns (uint8)'])[0]
		const repeated = createContract({ abi: [item, item] as const })
		expect(Object.getOwnPropertyNames(repeated.read)).toEqual(['get'])
		expectTypeOf<keyof typeof repeated.read>().toEqualTypeOf<'get'>()

		const split = createContract({ humanReadableAbi: ['function f(uint8) view', 'function f(uint16)'] as const })
		expect(Object.getOwnPropertyNames(split.read)).toEqual(['f'])
		expect(Object.getOwnPropertyNames(split.write)).toEqual(['f'])
	})

	it('uses the 256-bit names for the uint and int aliases of a JSON ABI', () => {
		const alias = <const TType extends string>(type: TType) =>
			({ type: 'function', name: 'f', stateMutability: 'pure', inputs: [{ type }], outputs: [] }) as const
		const contract = createContract({ abi: [alias('uint'), alias('int[]')] as const })
		expect(contract.read['f(uint256)'](1n).args).toEqual([1n])
		expect(contract.read['f(int256[])']([1n]).args).toEqual([[1n]])
	})

	it('infers arguments, outputs and event filters from the selected overload', () => {
		expectTypeOf<keyof typeof Vault.read>().toEqualTypeOf<'quote' | 'owner' | 'quote(uint256)' | 'quote(int256)'>()
		expectTypeOf<[string]>().not.toExtend<Parameters<(typeof Vault.read)['quote(int256)']>>()
		const action = Vault.read['quote(int256)'](1n)
		expectTypeOf(action.functionName).toEqualTypeOf<'quote'>()
		expectTypeOf(action.abi[0].outputs[0].type).toEqualTypeOf<'int256'>()
		expectTypeOf(action.to).toEqualTypeOf<Address>()

		// @ts-expect-error — the selected overload takes a number, not a string
		Vault.read['quote(int256)']('1')
		// @ts-expect-error — `value` is not indexed
		Vault.events['Transfer(address,address,uint256)']({ args: { value: 1n } })
	})
})
