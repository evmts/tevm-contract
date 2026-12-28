import { env } from 'node:process'
import * as fc from 'fast-check'
import { type Abi, encodeFunctionData } from 'viem'
import { expect, expectTypeOf, it } from 'vitest'
import { createContract } from './createContract.js'

// Failures print a seed and path. Replay one property with
// FUZZ_SEED=<seed> FUZZ_PATH=<path> pnpm vitest run src/selection.fuzz.spec.ts -t '<test name>'
const options = {
	seed: Number(env['FUZZ_SEED'] ?? 0x5e1ec7),
	numRuns: Number(env['FUZZ_RUNS'] ?? 160),
	...(env['FUZZ_PATH'] ? { path: env['FUZZ_PATH'] } : {}),
}
if (!Number.isSafeInteger(options.numRuns) || options.numRuns < 1)
	throw new Error('FUZZ_RUNS must be a positive integer')
if (!Number.isSafeInteger(options.seed)) throw new Error('FUZZ_SEED must be an integer')

// Generated ABIs are beyond literal inference, so these properties use a runtime view of the factory.
type Item = Extract<Abi[number], { name: string }>
type Action = { abi: Abi; functionName: string; args?: unknown[] }
type Table = Record<string, ((...args: unknown[]) => Action) & { abi: Abi }>
type Contract = Record<'read' | 'write' | 'events', Table>
const create = createContract as unknown as (params: object) => Contract

const mutabilities = ['view', 'pure', 'nonpayable', 'payable'] as const
const kinds = [...mutabilities, 'event', 'error'] as const
const routes = ['read', 'write', 'events'] as const

const routeOf = (item: Item) => {
	if (item.type === 'event') return 'events'
	if (item.type === 'error') return 'errors'
	return item.stateMutability === 'view' || item.stateMutability === 'pure' ? 'read' : 'write'
}

// A distinct width per position keeps otherwise identical declarations distinguishable.
const declarations = fc
	.array(fc.tuple(fc.constantFrom('alpha', 'beta', 'gamma'), fc.constantFrom(...kinds)), {
		maxLength: 12,
		size: 'max',
	})
	.map((entries) =>
		entries.map(([name, kind], index): Item => {
			const inputs = [{ name: 'marker', type: `bytes${index + 1}` }]
			if (kind === 'event') return { type: 'event', name, inputs }
			if (kind === 'error') return { type: 'error', name, inputs }
			return { type: 'function', name, inputs, outputs: [], stateMutability: kind }
		}),
	)

it('makes unrelated declaration interleaving affect only the order of exposed names', () => {
	const groupKey = (item: Item) => (item.type === 'error' ? 'errors' : `${routeOf(item)}:${item.name}`)
	fc.assert(
		fc.property(declarations, (abi) => {
			// Stable sorting keeps the order inside each overload group and among errors.
			const grouped = [...abi].sort((a, b) => groupKey(a).localeCompare(groupKey(b)))
			const source = create({ abi })
			const regrouped = create({ abi: grouped })
			for (const route of routes) {
				const names = [...new Set(abi.filter((item) => routeOf(item) === route).map((item) => item.name))]
				expect(Object.keys(source[route])).toEqual(names)
				expect(Object.keys(regrouped[route]).sort()).toEqual([...names].sort())
				for (const name of names) {
					const input = { strict: true }
					expect(source[route][name]!.abi).toEqual(regrouped[route][name]!.abi)
					expect(source[route][name]!(input)).toStrictEqual(regrouped[route][name]!(input))
				}
			}
		}),
		options,
	)
})

it('targets each arity within one overload group regardless of declaration order', () => {
	const word = fc.bigInt({ min: 0n, max: 2n ** 256n - 1n })
	fc.assert(
		fc.property(
			fc.shuffledSubarray([0, 1, 2, 3], { minLength: 4 }),
			fc.constantFrom(...mutabilities),
			fc.uniqueArray(word, { minLength: 3, maxLength: 3 }),
			(arities, stateMutability, values) => {
				const overloads = arities.map((length) => ({
					type: 'function' as const,
					name: 'select',
					inputs: Array.from({ length }, () => ({ type: 'uint256' })),
					outputs: [],
					stateMutability,
				}))
				const contract = create({ abi: overloads })
				const route = stateMutability === 'view' || stateMutability === 'pure' ? 'read' : 'write'
				for (const overload of overloads) {
					const args = values.slice(0, overload.inputs.length)
					const isolated: Action = { abi: [overload], functionName: 'select', args }
					expect(encodeFunctionData(contract[route]['select']!(...args))).toBe(encodeFunctionData(isolated))
				}
			},
		),
		options,
	)
})

it('treats undefined state as omitted while retaining every supplied positional argument', () => {
	const state = fc.record(
		{
			address: fc.constantFrom(undefined, `0x${'11'.repeat(20)}`),
			code: fc.constantFrom(undefined, '0x', '0x60'),
			bytecode: fc.constantFrom(undefined, '0x61'),
			deployedBytecode: fc.constantFrom(undefined, '0x62'),
		},
		{ requiredKeys: [] },
	)
	const args = fc.array(fc.constantFrom(undefined, null, false, 0, ''), { maxLength: 4 })
	const humanReadableAbi = ['function get() view', 'function set()', 'event Changed()']
	fc.assert(
		fc.property(state, args, (params, supplied) => {
			const present = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined))
			const contract = create({ humanReadableAbi, ...params })
			const omitted = create({ humanReadableAbi, ...present })
			for (const key of ['address', 'code', 'bytecode', 'deployedBytecode'])
				expect(Object.hasOwn(contract, key)).toBe(Object.hasOwn(present, key))

			for (const [route, name] of [
				['read', 'get'],
				['write', 'set'],
			] as const) {
				const action = contract[route][name]!(...supplied)
				expect(action).toStrictEqual(omitted[route][name]!(...supplied))
				expect(Object.hasOwn(action, 'args')).toBe(supplied.length > 0)
				if (supplied.length > 0) expect(action.args).toStrictEqual(supplied)
				expect(Object.hasOwn(action, 'code')).toBe(Object.hasOwn(present, 'code'))
				expect(Object.hasOwn(action, 'to')).toBe(Object.hasOwn(present, 'address'))
				expect(action).not.toHaveProperty('bytecode')
			}
			const filter = contract.events['Changed']!()
			expect(filter).toStrictEqual(omitted.events['Changed']!())
			expect(filter).not.toHaveProperty('code')
		}),
		options,
	)
})

it('types route membership and rejects argument lists that belong to another overload route', () => {
	const contract = createContract({
		humanReadableAbi: [
			'function pick(address) view',
			'function pick(bool, string) view',
			'function pick(bytes32)',
			'function put(uint256) payable',
			'event Picked(address indexed who)',
		] as const,
	})
	expectTypeOf<keyof typeof contract.read>().toEqualTypeOf<'pick' | 'pick(address)' | 'pick(bool,string)'>()
	expect(Object.keys(contract.read)).toEqual(['pick'])
	expectTypeOf<keyof typeof contract.write>().toEqualTypeOf<'pick' | 'put'>()
	expectTypeOf<keyof typeof contract.events>().toEqualTypeOf<'Picked'>()
	expect(contract.read.pick(true, 'yes')).toMatchObject({ functionName: 'pick', args: [true, 'yes'] })

	const rejected = () => [
		// @ts-expect-error payable functions are absent from the read route
		contract.read.put,
		// @ts-expect-error the bool overload also requires a string
		contract.read.pick(true),
		// @ts-expect-error this argument list belongs to the read route
		contract.write.pick(true, 'yes'),
	]
	expectTypeOf(rejected).toBeFunction()
})
