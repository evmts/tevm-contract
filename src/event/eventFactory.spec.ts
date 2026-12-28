import { formatAbi } from '@tevm/utils'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { createContract } from '../createContract.js'
import { dummyAbi } from '../test/fixtures.js'
import { eventsFactory } from './eventFactory.js'

const contract = createContract({
	humanReadableAbi: formatAbi(dummyAbi),
	name: 'DummyContract',
})

const dummyAbiNoEvent = dummyAbi.filter((abi) => abi.type !== 'event')

const contractNoEvent = createContract({
	humanReadableAbi: formatAbi(dummyAbiNoEvent),
	name: 'DummyContract',
})

describe(eventsFactory.name, () => {
	it('should generate event filter parameters', () => {
		const eventFilterParams = contract.events.exampleEvent({
			fromBlock: 'latest',
			toBlock: 'latest',
			args: {},
			strict: false,
		})
		expect(eventFilterParams.eventName).toMatchInlineSnapshot('"exampleEvent"')
		expect(eventFilterParams.event).toMatchInlineSnapshot('undefined')
		expect(eventFilterParams.args).toMatchInlineSnapshot('{}')
		expect(eventFilterParams.toBlock).toMatchInlineSnapshot('"latest"')
		expect(eventFilterParams.fromBlock).toMatchInlineSnapshot('"latest"')
		expect(eventFilterParams.strict).toMatchInlineSnapshot('false')
		expect(eventFilterParams.abi).toMatchInlineSnapshot(`
			[
			  {
			    "inputs": [
			      {
			        "name": "data",
			        "type": "string",
			      },
			    ],
			    "name": "exampleEvent",
			    "type": "event",
			  },
			]
		`)
	})

	it('creates an unfiltered event action without parameters', () => {
		expect(contract.events.exampleEvent()).toEqual(contract.events.exampleEvent({}))
	})

	it('should return an empty object when the provided abi includes no events', () => {
		expect(Object.keys(contractNoEvent.events)).toHaveLength(0)
	})

	it('should return an empty object when abi is an empty array', () => {
		const events = eventsFactory({ events: [] })
		expect(Object.keys(events)).toHaveLength(0)
	})
})

describe('event address composition', () => {
	const zero = '0x0000000000000000000000000000000000000000' as const
	const first = '0x1111111111111111111111111111111111111111' as const
	const second = '0x2222222222222222222222222222222222222222' as const
	const humanReadableAbi = ['event Foo(address indexed from, uint256 value)'] as const
	const createUnbound = () => createContract({ name: 'Foo', humanReadableAbi })
	const createBound = (address: typeof zero | typeof first) =>
		createContract({ name: 'Foo', humanReadableAbi, address })

	it('omits address from an unbound creator so spreading keeps an explicit address', () => {
		const { Foo } = createUnbound().events
		expect(Foo).not.toHaveProperty('address')
		expect({ address: first, ...Foo }.address).toBe(first)
	})

	it('omits address from an unbound action so spreading keeps an explicit address', () => {
		const action = createUnbound().events.Foo()
		expect(action).not.toHaveProperty('address')
		expect({ address: first, ...action }.address).toBe(first)
	})

	it('preserves indexed args and filter options when composing an unbound action', () => {
		const params = { args: { from: second }, fromBlock: 1n, toBlock: 'latest', strict: true } as const
		expect({ address: first, ...createUnbound().events.Foo(params) }).toMatchObject({
			...params,
			address: first,
			eventName: 'Foo',
		})
	})

	it.each([zero, first])('includes bound address %s on the creator and action', (address) => {
		const { Foo } = createBound(address).events
		expect(Foo).toHaveProperty('address', address)
		expect(Foo({ args: { from: second } })).toHaveProperty('address', address)
	})

	it('binds an address without mutating the unbound contract', () => {
		const unbound = createUnbound()
		const bound = unbound.withAddress(first)
		expect(bound.events.Foo).toHaveProperty('address', first)
		expect(bound.events.Foo()).toHaveProperty('address', first)
		expect(unbound.events.Foo).not.toHaveProperty('address')
		expect(unbound.events.Foo()).not.toHaveProperty('address')
	})

	it('rebinds to a new address without changing the original binding', () => {
		const original = createBound(first)
		const rebound = original.withAddress(second)
		expect(rebound.events.Foo).toHaveProperty('address', second)
		expect(rebound.events.Foo()).toHaveProperty('address', second)
		expect(original.events.Foo).toHaveProperty('address', first)
		expect(original.events.Foo()).toHaveProperty('address', first)
	})

	it('keeps events unbound after withCode', () => {
		const { Foo } = createUnbound().withCode('0x00').events
		expect(Foo).not.toHaveProperty('address')
		expect(Foo()).not.toHaveProperty('address')
	})

	it('infers address presence, event name and indexed args', () => {
		const unbound = createUnbound().events.Foo
		const bound = createBound(first).events.Foo
		expectTypeOf(unbound).not.toHaveProperty('address')
		expectTypeOf(unbound.eventName).toEqualTypeOf<'Foo'>()

		const creatorAddress: `0x${string}` = bound.address
		const actionAddress: `0x${string}` = bound().address
		expect([creatorAddress, actionAddress]).toEqual([first, first])

		// @ts-expect-error indexed `from` must be an address
		unbound({ args: { from: 1n } })
	})

	it('preserves caller-supplied address lists when composing a filter', () => {
		const addresses = [first, second] as const
		expect({ address: addresses, ...createUnbound().events.Foo() }.address).toBe(addresses)
	})
})
