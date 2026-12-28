import { parseAbi } from '@tevm/utils'
import { encodeEventTopics, padHex } from 'viem'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { createContract } from '../createContract.js'
import { eventsFactory } from './eventFactory.js'

const one = '0x0000000000000000000000000000000000000001'
const two = '0x0000000000000000000000000000000000000002'
const signatures = [
	'event Tagged(address indexed owner, string note, uint256 indexed id)',
	'event Empty()',
	'event Flag(bool indexed enabled)',
	'event Position(address indexed, uint256 indexed)',
] as const

const fixture = () => createContract({ humanReadableAbi: signatures })

describe('event filter semantics', () => {
	it('keeps indexed fields on either side of a nonindexed argument in declaration order', () => {
		const filter = fixture().events.Tagged({ args: { id: 2n, owner: one } })
		expect(encodeEventTopics(filter).slice(1)).toEqual([padHex(one), padHex('0x02')])
	})

	it('preserves a wildcard before an explicitly selected later topic', () => {
		const filter = fixture().events.Tagged({ args: { id: 7n } })
		expect(encodeEventTopics(filter).slice(1)).toEqual([null, padHex('0x07')])
	})

	it('preserves the order of alternatives inside an indexed address topic', () => {
		const filter = fixture().events.Tagged({ args: { owner: [two, one] } })
		expect(encodeEventTopics(filter)[1]).toEqual([padHex(two), padHex(one)])
	})

	it('keeps an indexed false value distinct from an unspecified topic', () => {
		const filter = fixture().events.Flag({ args: { enabled: false } })
		expect(filter.args).toStrictEqual({ enabled: false })
		expect(fixture().events.Flag()).not.toHaveProperty('args')
	})

	it('accepts positional filters for unnamed indexed parameters', () => {
		const filter = fixture().events.Position({ args: [two, 4n] })
		expect(encodeEventTopics(filter).slice(1)).toEqual([padHex(two), padHex('0x04')])
	})

	it('keeps nonindexed fields out of the public filter argument type', () => {
		const event = fixture().events.Tagged
		type Fields = NonNullable<NonNullable<Parameters<typeof event>[0]>['args']>
		expectTypeOf<Fields>().not.toHaveProperty('note')
		expectTypeOf<Fields>().toHaveProperty('owner')
	})

	it('does not carry filter options into later calls of the same creator', () => {
		const { Tagged } = fixture().events
		Tagged({ fromBlock: 1n, toBlock: 'latest', strict: true, args: { owner: one } })
		const next = Tagged()
		for (const key of ['fromBlock', 'toBlock', 'strict', 'args']) expect(Object.hasOwn(next, key)).toBe(false)
	})

	it('does not mutate a frozen filter while supplying the bound address', () => {
		const options = Object.freeze({ args: Object.freeze({ owner: two }), strict: true })
		const filter = fixture().withAddress(one).events.Tagged(options)
		expect(filter).toMatchObject({ address: one, args: { owner: two }, strict: true })
		expect(options).not.toHaveProperty('address')
	})

	it('copies top-level filter options at invocation time', () => {
		const range = { fromBlock: 0n, toBlock: 9n }
		const action = fixture().events.Empty(range)
		range.fromBlock = 8n
		expect(action.fromBlock).toBe(0n)
		expect(fixture().events.Empty(range).fromBlock).toBe(8n)
	})

	it('keeps pending and finalized selectors as supplied without reordering the range', () => {
		const action = fixture().events.Empty({ fromBlock: 'pending', toBlock: 'finalized' })
		expect(action).toMatchObject({ fromBlock: 'pending', toBlock: 'finalized' })
	})

	it('emits only the signature topic for a zero-input event', () => {
		const action = fixture().events.Empty()
		expect(encodeEventTopics(action)).toHaveLength(1)
		expect(action.humanReadableAbi).toEqual(['event Empty()'])
	})

	it('allows an emitter override for one call and keeps the original binding', () => {
		const unbound = fixture().events.Tagged
		const bound = fixture().withAddress(one).events.Tagged
		const addresses = [one, two] as const
		const selected = unbound({ address: one })
		const multiple = bound({ address: addresses, args: { owner: two } })
		expectTypeOf(selected.address).toEqualTypeOf<typeof one>()
		expectTypeOf(multiple.address).toEqualTypeOf<typeof addresses>()
		expect(selected.address).toBe(one)
		expect(multiple.address).toBe(addresses)
		expect(bound({ address: two }).address).toBe(two)
		expect(unbound({ address: addresses }).address).toBe(addresses)
		expect(bound({ address: undefined }).address).toBe(one)
		expect(unbound({ address: undefined })).not.toHaveProperty('address')
		expect(bound().address).toBe(one)
		expect(unbound()).not.toHaveProperty('address')
	})

	it('does not derive an event address from indexed address filters', () => {
		const action = fixture().events.Tagged({ args: { owner: one } })
		expect(Object.hasOwn(action, 'address')).toBe(false)
		expect({ address: two, ...action }).toMatchObject({ address: two, args: { owner: one } })
	})
})

describe('event metadata ownership', () => {
	it('accepts only filter options from objects carrying unrelated metadata', () => {
		const contract = createContract({ humanReadableAbi: signatures, bytecode: '0x60', deployedBytecode: '0x61' })
		const options = Object.freeze({
			...contract.events.Empty(),
			abi: [],
			bytecode: '0xff',
			deployedBytecode: '0xfe',
			code: '0xfd',
			event: parseAbi(signatures)[1],
			strict: false,
			fromBlock: 0n,
			toBlock: 'latest',
			args: { owner: two },
		} as const)
		const unbound = contract.events.Tagged
		const bound = contract.withAddress(one).events.Tagged
		for (const [filter, expected] of [
			[unbound(options), unbound()],
			[bound(options), bound()],
		] as const) {
			expect(filter).toStrictEqual({
				...expected,
				strict: false,
				fromBlock: 0n,
				toBlock: 'latest',
				args: { owner: two },
			})
		}
	})

	it('does not let changes to creator metadata rewrite generated actions', () => {
		const { Tagged } = fixture().events
		Reflect.set(Tagged.abi, 'length', 0)
		Reflect.set(Tagged.humanReadableAbi, 0, 'event Wrong()')
		Reflect.set(Tagged, 'eventName', 'Wrong')
		expect(Tagged()).toMatchObject({
			eventName: 'Tagged',
			abi: [parseAbi(signatures)[0]],
			humanReadableAbi: [signatures[0]],
		})
	})

	it('keeps a detached event creator bound to its original address across sibling bindings', () => {
		const original = fixture().withAddress(one)
		const { Tagged } = original.events
		const sibling = original.withAddress(two)
		expect(sibling.events.Tagged().address).toBe(two)
		expect(Tagged().address).toBe(one)
	})

	it('keeps the exact JSON tuple components on event metadata after rebinding', () => {
		const input = {
			type: 'tuple[]',
			name: 'items',
			indexed: false,
			internalType: 'struct List.Item[]',
			components: [{ name: 'amount', type: 'uint256' }],
		} as const
		const abi = [{ type: 'event', name: 'Batch', inputs: [input] }] as const
		const bound = createContract({ abi }).withAddress(one)
		expectTypeOf(bound.events.Batch.abi[0]).toEqualTypeOf<(typeof abi)[0]>()
		expectTypeOf(bound.events.Batch().abi[0].inputs[0]).toEqualTypeOf<typeof input>()
		expect(bound.events.Batch.abi).toEqual(abi)
		expect(bound.events.Batch().abi).toEqual(abi)
	})

	it('shadows colliding event names with the final declaration while retaining unrelated creators', () => {
		const events = parseAbi(['event Changed(bool ok)', 'event Other()', 'event Changed(uint256 id)'])
		const table = eventsFactory({ events })
		expect(Object.keys(table)).toEqual(['Changed', 'Other'])
		expect(table['Changed']!().abi).toEqual([events[2]])
		expect(table['Other']!().abi).toEqual([events[1]])
	})
})
