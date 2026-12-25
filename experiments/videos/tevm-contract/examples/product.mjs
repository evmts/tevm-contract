// Product tutorial: build a contract object, deploy it to a local in-process EVM,
// read, write, decode the event and read again. No network, node or wallet.
import assert from 'node:assert/strict'
import { createEVM } from '@ethereumjs/evm'
import { createAddressFromString } from '@ethereumjs/util'
import { SimpleContract } from '@tevm/contract'
import {
	decodeEventLog,
	decodeFunctionResult,
	encodeDeployData,
	encodeFunctionData,
	getAddress,
	hexToBytes,
	toHex,
} from 'viem'

const evm = await createEVM()
const out = {}

// 1. deploy(42n) is data; the EVM runs it.
const deployment = SimpleContract.deploy(42n)
const created = await evm.runCall({ data: hexToBytes(encodeDeployData(deployment)), gasLimit: 2_000_000n })
assert.equal(created.execResult.exceptionError, undefined)
out.deployKeys = Object.keys(deployment)
out.address = getAddress(created.createdAddress.toString())

// 2. Bind the address. The original stays unbound.
const counter = SimpleContract.withAddress(out.address)
assert.equal(SimpleContract.address, undefined)

const run = async (action) => {
	const { execResult } = await evm.runCall({
		to: createAddressFromString(action.to),
		data: hexToBytes(encodeFunctionData(action)),
		gasLimit: 200_000n,
	})
	assert.equal(execResult.exceptionError, undefined)
	return execResult
}
const read = async () => {
	const action = counter.read.get()
	const { returnValue } = await run(action)
	return decodeFunctionResult({ ...action, data: toHex(returnValue) })
}

// 3. Read, write, read.
const action = counter.read.get()
out.readKeys = Object.keys(action)
out.readFunction = action.functionName
out.readTo = action.to
out.readCalldata = encodeFunctionData(action)
out.before = await read()
const written = await run(counter.write.set(100n))
out.writeCalldata = encodeFunctionData(counter.write.set(100n))
const [, topics, data] = written.logs[0]
const { eventName, args } = decodeEventLog({
	abi: counter.events.ValueSet().abi,
	topics: topics.map((t) => toHex(t)),
	data: toHex(data),
})
out.logCount = written.logs.length
out.event = eventName
out.eventValue = args.newValue
out.after = await read()

// 4. Two ways to notice a mistake.
out.setOnRead = typeof counter.read.set
try {
	SimpleContract.withAddress('0x1234')
} catch (error) {
	out.badAddress = error.name
}

assert.equal(out.before, 42n)
assert.equal(out.eventValue, 100n)
assert.equal(out.after, 100n)
assert.equal(out.setOnRead, 'undefined')
assert.ok(out.badAddress)
console.log(JSON.stringify(out, (_, v) => (typeof v === 'bigint' ? `${v}n` : v), 2))
