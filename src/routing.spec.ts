import { type AbiFunction, parseAbi } from '@tevm/utils'
import { describe, expect, it } from 'vitest'
import { functionActions } from './functionActions.js'

const route = (name: string, stateMutability: AbiFunction['stateMutability'], arg = 'uint256'): AbiFunction => ({
	type: 'function',
	name,
	inputs: [{ type: arg }],
	outputs: [],
	stateMutability,
})

const standard = ['view', 'pure'] as const
const errors = parseAbi(['error Denied(address account)', 'error Unavailable()'])
const lookup = route('lookup', 'view')
const update = route('update', 'nonpayable')
const alias = route('lookup', 'pure', 'bytes4')
const mixed = [lookup, update, alias]

describe('functionActions eligibility and grouping', () => {
	it('produces no creators with an empty mutability selection', () => {
		expect(functionActions({ methods: mixed, errors }, [])).toStrictEqual({})
	})

	it('selects a strict subset within a read group', () => {
		const group = functionActions({ methods: mixed, errors }, ['view'])
		expect(group['lookup']!(0n).abi).toEqual([lookup, ...errors])
	})

	it('does not multiply overloads for repeated mutability selectors', () => {
		const group = functionActions({ methods: mixed, errors: [] }, ['pure', 'view', 'pure'])
		expect(group['lookup']!(0n).abi).toEqual([lookup, alias])
	})

	it('can select both read and write methods without regrouping by mutability', () => {
		const action = functionActions({ methods: mixed, errors }, ['nonpayable', 'pure', 'view'])
		expect(Object.keys(action)).toEqual(['lookup', 'update'])
		expect(action['update']!(2n).abi).toEqual([update, ...errors])
		expect(action['lookup']!(3n).abi).toEqual([lookup, alias, ...errors])
	})

	it('orders creator keys by first eligible declaration, ignoring earlier ineligible declarations', () => {
		const methods = [route('alpha', 'payable'), route('beta', 'pure'), route('alpha', 'view')]
		expect(Object.keys(functionActions({ methods, errors }, standard))).toEqual(['beta', 'alpha'])
	})

	it('ignores a later write overload when selecting read metadata', () => {
		const methods = [lookup, alias, route('lookup', 'nonpayable', 'string')]
		const read = functionActions({ methods, errors }, standard)['lookup']!
		expect(read.abi).toEqual([alias])
		expect(read.humanReadableAbi).toEqual(['function lookup(bytes4) pure'])
	})

	it('preserves duplicate declarations from concatenated ABIs', () => {
		const action = functionActions({ methods: [lookup, lookup], errors }, standard)['lookup']!
		expect(action(1n).abi).toEqual([lookup, lookup, ...errors])
		expect(Object.keys(functionActions({ methods: [lookup, lookup], errors }, standard))).toEqual(['lookup'])
	})

	it('keeps case-sensitive Solidity identifiers separate', () => {
		const capitalized = route('Lookup', 'view', 'bool')
		const actions = functionActions({ methods: [lookup, capitalized], errors: [] }, standard)
		expect(actions['Lookup']!(true).abi).toEqual([capitalized])
		expect(actions['lookup']!(3n).abi).toEqual([lookup])
	})

	it('does not turn an event in a mixed ABI into a function overload', () => {
		const methods = [lookup, ...parseAbi(['event lookup(uint256 id)'])]
		const actions = functionActions({ methods, errors: [] }, standard)
		expect(actions['lookup']!(3n).abi).toEqual([lookup])
	})

	it('supports an own property with the same name as Object.prototype.toString', () => {
		const actions = functionActions({ methods: [route('toString', 'pure')], errors }, standard)
		expect(Object.hasOwn(actions, 'toString')).toBe(true)
		expect(Object.values(actions)[0]!(4n)).toMatchObject({ functionName: 'toString', args: [4n] })
	})

	it('materializes __proto__ as a data property without changing the action table prototype', () => {
		const actions = functionActions({ methods: [route('__proto__', 'view')], errors }, standard)
		expect(Object.getPrototypeOf(actions)).toBe(Object.prototype)
		expect(Object.hasOwn(actions, '__proto__')).toBe(true)
		expect(Object.values(actions)[0]!(5n)).toMatchObject({ functionName: '__proto__', args: [5n] })
	})
})

describe('function action template lifetime', () => {
	it('freezes group membership at factory creation even if the original method list changes', () => {
		const methods = [lookup]
		const actions = functionActions({ methods, errors: [] }, standard)
		methods.push(alias)
		expect(actions['lookup']!(1n).abi).toEqual([lookup])
		expect(functionActions({ methods, errors: [] }, standard)['lookup']!(1n).abi).toEqual(methods)
	})

	it('does not expose a mutable error-list container to existing actions', () => {
		const mutable = [...errors]
		const action = functionActions({ methods: [lookup], errors: mutable }, standard)['lookup']!
		mutable.reverse()
		mutable.pop()
		expect(action(7n).abi).toEqual([lookup, ...errors])
	})

	it('keeps a bound creator independent of subsequent edits to its options object', () => {
		const options = { methods: mixed, errors, code: '0x12' as `0x${string}` }
		const action = functionActions(options, standard)['lookup']!
		options.code = '0x34'
		expect(action(1n).code).toBe('0x12')
	})

	it('keeps actions independent when a caller reorders a returned overload list', () => {
		const creator = functionActions({ methods: mixed, errors }, standard)['lookup']!
		const a = creator(1n)
		const b = creator(2n)
		Reflect.set(a.abi, 0, alias)
		expect(b.abi).toEqual([lookup, alias, ...errors])
		expect(creator.abi).toEqual([alias])
	})

	it('keeps positional arguments in a fresh container when a consumer replaces an argument', () => {
		const creator = functionActions({ methods: mixed, errors }, standard)['lookup']!
		const first = creator(8n)
		const next = creator(8n)
		Reflect.set(first.args!, 0, 9n)
		expect(next.args).toEqual([8n])
		expect(creator(8n).args).toEqual([8n])
	})

	it('does not use the invocation receiver for binding data', () => {
		const creator = functionActions({ methods: mixed, errors }, standard)['lookup']!
		const action = creator.call({ address: '0x01', code: '0x02', functionName: 'other' }, 3n)
		expect(action).not.toHaveProperty('address')
		expect(action).not.toHaveProperty('code')
		expect(action.functionName).toBe('lookup')
	})

	it('distinguishes a supplied empty array argument from an omitted rest list', () => {
		const methods = [route('batch', 'payable', 'uint256[]')]
		const batch = functionActions({ methods, errors: [] }, ['payable'])['batch']!
		expect(batch([]).args).toEqual([[]])
		expect(batch()).not.toHaveProperty('args')
	})
})
