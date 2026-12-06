import assert from 'node:assert/strict'
import { createContract } from '../src/createContract.js'

const humanReadableAbi = ['function count() view returns (uint256)'] as const
const build = () => createContract({ name: 'Counter', humanReadableAbi })
const warm = build()
const expected = {
	abi: [{ name: 'count', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256' }] }],
	functionName: 'count',
	humanReadableAbi: ['function count() view returns (uint256)'],
}
const samples: Record<string, number[]> = { cold: [], warm: [] }
for (let i = -500; i < 5000; i++) {
	for (const mode of i % 2 ? ['cold', 'warm'] : ['warm', 'cold']) {
		const start = process.hrtime.bigint()
		const action = (mode === 'cold' ? build() : warm).read.count()
		const elapsed = Number(process.hrtime.bigint() - start)
		assert.deepEqual(action, expected)
		if (i >= 0) samples[mode]?.push(elapsed)
	}
}
for (const [mode, values] of Object.entries(samples)) {
	values.sort((a, b) => a - b)
	assert.equal(values.length, 5000)
	const q = (p: number) => Number(values[Math.ceil(p * values.length) - 1])
	console.log(mode, 'ns', { median: q(0.5), p95: q(0.95), p99: q(0.99), iqr: q(0.75) - q(0.25) })
}
