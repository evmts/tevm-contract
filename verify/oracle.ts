import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { type Abi, encodeFunctionData, toFunctionSelector } from 'viem'
import { createContract } from '../src/createContract.js'

function oracle(inputs: string[], ...args: string[]) {
	const dir = mkdtempSync(`${tmpdir()}/dispatch-`)
	try {
		const file = `${dir}/cases`
		writeFileSync(file, inputs.join('\n'))
		const output = execFileSync('verify/lean/.lake/build/bin/oracle', [file, ...args], { encoding: 'utf8' })
		const rows = output.trimEnd().split('\n')
		assert.equal(rows.length, inputs.length)
		return rows
	} finally {
		rmSync(dir, { recursive: true, force: true })
	}
}

const inputs = Array.from({ length: 6 ** 5 }, (_, i) => i.toString(6).padStart(5, '0'))
const rows = oracle(inputs)
for (const [i, digits] of inputs.entries()) {
	const name = ['probe', '__proto__', 'constructor'][i % 3]
	const abi = Array.from(digits, (d, position) => {
		// Give each event a distinct width so that the last-event assertion can fail.
		const width = d === '4' ? position + 7 : Number(d) + 1
		const inputs = [{ name: 'x', type: `uint${width * 8}` }]
		if (d === '4') return { name, inputs, type: 'event' }
		if (d === '5') return { name: 'Oops', inputs, type: 'error' }
		return {
			name,
			inputs,
			type: 'function',
			outputs: [],
			stateMutability: ['pure', 'view', 'nonpayable', 'payable'][Number(d)],
		}
	})
	const c = createContract({ name: 'Probe', abi })
	const [read, write, events, errors] = rows[i].split(':')
	assert.deepEqual(Object.keys(c.events), events ? [name] : [])
	if (events) {
		const filter = c.events[name]()
		assert.deepEqual(filter.abi, [abi[digits.lastIndexOf('4')]])
		assert.equal(Object.hasOwn(c.events[name], 'address'), false)
		assert.equal(Object.hasOwn(filter, 'address'), false)
		const address = '0x1111111111111111111111111111111111111111'
		assert.equal({ address, ...filter }.address, address)
		const bound = c.withAddress(address).events[name]
		assert.equal(bound.address, address)
		assert.equal(bound().address, address)
	}
	for (const [lane, expected] of [
		[c.read, read],
		[c.write, write],
	]) {
		assert.deepEqual(Object.keys(lane), expected ? [name] : [])
		if (!expected) continue
		const items = Array.from(expected + errors, (d) => abi[digits.indexOf(d)])
		const creator = lane[name]
		assert.deepEqual(creator.abi, [items[expected.length - 1]])
		const action = creator(0)
		assert.deepEqual(action.abi, items)
		assert.equal(action.functionName, name)
		const selector = toFunctionSelector(`${name}(${items[expected.length - 1].inputs[0].type})`)
		// Zero matches every unsigned width. viem rejects ambiguous overloads, while
		// the creator exposes the last declaration selected by the Lean model.
		if (new Set(expected).size > 1) {
			assert.throws(() => encodeFunctionData(action), { name: 'AbiItemAmbiguityError' })
			assert.equal(encodeFunctionData({ ...action, abi: creator.abi }).slice(0, 10), selector)
		} else {
			assert.equal(encodeFunctionData(action).slice(0, 10), selector)
		}
		action.abi.length = 0
		assert.deepEqual(creator().abi, items)
	}
}
console.log(inputs.length, 'Lean differential vectors')

// Distinct widths make every declaration identifiable even within a single
// mutability. Each generated case starts from a separate seed.
const names = ['probe', 'other', '__proto__', 'constructor']
function generate(seed: number) {
	let state = seed
	const draw = (limit: number) => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0
		return Math.floor((state / 2 ** 32) * limit)
	}
	return Array.from({ length: 1 + draw(24) }, () => String.fromCharCode(65 + draw(6 * names.length))).join('')
}

function at<T>(items: readonly T[], index: unknown, field: string): T {
	assert.ok(typeof index === 'number' && Number.isSafeInteger(index), `Invalid ${field} index: ${String(index)}`)
	const entry = items[index]
	assert.ok(entry !== undefined, `${field} index ${index} outside array of length ${items.length}`)
	return entry
}

const mutabilities = ['pure', 'view', 'nonpayable', 'payable'] as const

function declaration(letter: string, i: number): Abi[number] {
	const code = letter.charCodeAt(0) - 65
	const kind = code % 6
	const name = at(names, Math.floor(code / 6), 'generated name')
	const inputs = [{ name: 'x', type: `uint${8 * (i + 1)}` }]
	if (kind === 4) return { name, inputs, type: 'event' }
	if (kind === 5) return { name: `Error${i}`, inputs, type: 'error' }
	return {
		name,
		inputs,
		type: 'function',
		outputs: [],
		stateMutability: at(mutabilities, kind, 'mutability'),
	}
}

type Group = [name: string, last: Abi[number], entries: Abi]

function parseGroups(groups: unknown, abi: Abi): Group[] {
	assert.ok(Array.isArray(groups), 'Expected an array of Lean dispatch groups')
	return groups.map((group: unknown): Group => {
		assert.ok(Array.isArray(group) && group.length >= 3, 'Expected a name, creator and at least one action entry')
		const [id, last, ...positions] = group
		const entries = positions.map((pos) => at(abi, pos, 'action'))
		return [at(names, id, 'name'), at(abi, last, 'creator'), entries]
	})
}

function checkIndexed(letters: string, expected: unknown) {
	const abi = Array.from(letters, declaration)
	const contract = createContract({ name: 'Indexed', abi })
	assert.ok(Array.isArray(expected) && expected.length === 2, 'Expected read and write groups from Lean')
	for (const [lane, groups] of [
		[contract.read, parseGroups(expected[0], abi)],
		[contract.write, parseGroups(expected[1], abi)],
	] as const) {
		assert.deepEqual(
			Object.keys(lane),
			groups.map(([name]) => name),
		)
		for (const [name, last, entries] of groups) {
			const creator: unknown = Reflect.get(lane, name)
			assert.ok(
				typeof creator === 'function' && 'functionName' in creator && 'abi' in creator,
				`Invalid creator ${name}`,
			)
			assert.equal(creator.functionName, name)
			assert.deepEqual(creator.abi, [last])
			const action: unknown = creator(0)
			assert.ok(
				action && typeof action === 'object' && 'functionName' in action && 'abi' in action,
				`Invalid action ${name}`,
			)
			assert.equal(action.functionName, name)
			assert.deepEqual(action.abi, entries)
		}
	}
}

const seed = Number(process.env['FUZZ_SEED'] ?? 518833)
assert.ok(Number.isInteger(seed) && seed >= 0 && seed <= 0xffffffff, 'FUZZ_SEED must be a uint32')
// Include an empty ABI and an interleaving of errors, names and repeated pure methods.
const cases = [
	'',
	'FAGACFLJ',
	...Array.from({ length: 256 }, (_, i) => generate((seed + Math.imul(i, 0x9e3779b9)) >>> 0)),
]
const indexed = oracle(cases, 'indexed')
for (const [i, letters] of cases.entries()) {
	try {
		checkIndexed(letters, JSON.parse(at(indexed, i, 'oracle row')))
	} catch (cause) {
		throw new Error(`FUZZ_SEED=${seed} node verify/oracle.ts (indexed case ${i}, input "${letters}")`, { cause })
	}
}
console.log(cases.length, 'indexed Lean differential vectors, seed', seed)
