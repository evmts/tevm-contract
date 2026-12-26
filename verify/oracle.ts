import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { encodeFunctionData, toFunctionSelector } from 'viem'
import { createContract } from '../src/createContract.js'

const inputs = Array.from({ length: 6 ** 5 }, (_, i) => i.toString(6).padStart(5, '0'))
const dir = mkdtempSync(`${tmpdir()}/dispatch-`)
const file = `${dir}/cases`
writeFileSync(file, inputs.join('\n'))
const rows = execFileSync('verify/lean/.lake/build/bin/oracle', [file], { encoding: 'utf8' }).trimEnd().split('\n')
rmSync(dir, { recursive: true })
assert.equal(rows.length, inputs.length)
for (const [i, digits] of inputs.entries()) {
	const name = ['probe', '__proto__', 'constructor'][i % 3]
	const abi = Array.from(digits, (d) => {
		const inputs = [{ name: 'x', type: `uint${(Number(d) + 1) * 8}` }]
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
