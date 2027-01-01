// Engineering trace: one overloaded ERC721 call from ABI to calldata, plus timing.
// Pass --bench to include the timing samples.
import assert from 'node:assert/strict'
import { ERC721, createContract } from '@tevm/contract'
import { encodeFunctionData, getAddress, toFunctionSelector } from 'viem'

const nft = ERC721.withAddress('0x0000000000000000000000000000000000000721')
const from = '0x0000000000000000000000000000000000000001'
const to = '0x0000000000000000000000000000000000000002'
const lanes = { functions: 0, view: 0, pure: 0, nonpayable: 0, payable: 0, event: 0, error: 0, constructor: 0 }
for (const item of nft.abi) {
	if (item.type === 'function') {
		lanes.functions++
		lanes[item.stateMutability]++
	} else lanes[item.type]++
}
const three = nft.write.safeTransferFrom(from, to, 7n)
const four = nft.write.safeTransferFrom(from, to, 7n, '0xbeef')
const functionsIn = (abi) => abi.filter((x) => x.type === 'function').length
const out = {
	abiItems: nft.abi.length,
	lanes,
	readNames: Object.keys(nft.read).length,
	writeNames: Object.keys(nft.write).length,
	eventNames: Object.keys(nft.events).length,
	actionKeys: Object.keys(three),
	actionAbi: three.abi.length,
	actionOverloads: functionsIn(three.abi),
	actionErrors: three.abi.filter((x) => x.type === 'error').length,
	creatorAbi: nft.write.safeTransferFrom.abi.length,
	creatorInputs: nft.write.safeTransferFrom.abi[0].inputs.length,
	selector3: encodeFunctionData(three).slice(0, 10),
	selector4: encodeFunctionData(four).slice(0, 10),
	calldataBytes3: (encodeFunctionData(three).length - 2) / 2,
	calldataBytes4: (encodeFunctionData(four).length - 2) / 2,
	freshAbiArray: nft.write.safeTransferFrom(from, to, 7n).abi !== three.abi,
	sharedAbiOnBind: nft.abi === ERC721.abi,
}
assert.equal(out.selector3, toFunctionSelector('safeTransferFrom(address,address,uint256)'))
assert.equal(out.selector4, toFunctionSelector('safeTransferFrom(address,address,uint256,bytes)'))
assert.equal(out.actionOverloads, 2)
assert.equal(out.creatorInputs, 4)
assert.equal(three.to, getAddress(nft.address))
assert.equal(out.readNames, lanes.view + lanes.pure)
assert.equal(out.writeNames, lanes.nonpayable + lanes.payable - 1)

if (process.argv.includes('--bench')) {
	const cases = {
		construct: () => createContract({ name: 'NFT', humanReadableAbi: ERC721.humanReadableAbi }),
		bind: () => ERC721.withAddress(from),
		action: () => nft.write.safeTransferFrom(from, to, 7n),
		encode: () => encodeFunctionData(three),
	}
	const samples = Object.fromEntries(Object.keys(cases).map((k) => [k, []]))
	for (let i = -500; i < 5000; i++) {
		for (const [name, fn] of Object.entries(cases)) {
			const start = process.hrtime.bigint()
			const value = fn()
			const elapsed = Number(process.hrtime.bigint() - start)
			assert.ok(value)
			if (i >= 0) samples[name].push(elapsed)
		}
	}
	out.bench = { node: process.version, samples: 5000, warmup: 500, unit: 'ns' }
	for (const [name, values] of Object.entries(samples)) {
		values.sort((a, b) => a - b)
		const q = (p) => values[Math.ceil(p * values.length) - 1]
		out.bench[name] = { median: q(0.5), p95: q(0.95) }
	}
}
console.log(JSON.stringify(out, null, 2))
