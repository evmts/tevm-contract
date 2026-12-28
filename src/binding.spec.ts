import { decodeFunctionData, encodeFunctionData, getAddress } from 'viem'
import { describe, expect, it } from 'vitest'
import { createContract } from './createContract.js'

const first = '0x6b175474e89094c44da98b954eedeac495271d0f'
const second = '0x0000000000000000000000000000000000000000'

function fixture() {
	return createContract({
		name: 'Registry',
		humanReadableAbi: [
			'constructor(bool open)',
			'error Missing(uint256 id)',
			'function lookup(uint256 id) view returns (bool)',
			'function save(bool value) payable',
			'event Saved(bool indexed value)',
			'error Closed()',
			'function clear()',
		] as const,
		bytecode: '0x6001',
		deployedBytecode: '0x6002',
	})
}

describe('binding and action ownership', () => {
	it('does not overwrite caller defaults when spreading an unbound function action', () => {
		const root = fixture()
		const defaults = { to: first, address: first, code: '0x01' }
		for (const action of [root.read.lookup(0n), root.write.clear()]) {
			expect({ ...defaults, ...action }).toMatchObject(defaults)
			for (const key of Object.keys(defaults)) expect(Object.hasOwn(action, key)).toBe(false)
		}
	})

	it('treats an explicit empty code as an override on reads and writes', () => {
		const local = fixture().withCode('0x6000').withCode('0x')
		expect(local.read.lookup(0n).code).toBe('0x')
		expect(local.write.clear().code).toBe('0x')
		expect(local.write.save.code).toBe('0x')
	})

	it('preserves the initial code when validating and replacing an initial address', () => {
		const base = createContract({
			address: first,
			code: '0x6003',
			humanReadableAbi: ['function ping() pure returns (bool)'] as const,
		})
		expect(base.read.ping()).toMatchObject({ to: getAddress(first), code: '0x6003' })
		expect(base.withAddress(second).read.ping()).toMatchObject({ address: second, to: second, code: '0x6003' })
	})

	it('rejects malformed initial addresses before returning any contract', () => {
		expect(() => createContract({ humanReadableAbi: ['function ping()'] as const, address: '0x1234' })).toThrow()
	})

	it('does not reuse creation or deployed bytes as local execution overrides', () => {
		const root = fixture()
		expect(root).not.toHaveProperty('code')
		expect(root.write.save(false)).not.toHaveProperty('code')
		expect(root.read.lookup(0n)).not.toHaveProperty('code')
	})

	it('does not deploy execution overrides when creation bytecode is absent', () => {
		const local = createContract({
			humanReadableAbi: ['function ping()'] as const,
			code: '0x00',
			deployedBytecode: '0x01',
		})
		expect(() => local.deploy()).toThrow('Bytecode is required')
	})

	it('keeps the deployment payload independent of runtime bindings', () => {
		const root = fixture()
		const deployed = root.withAddress(first).withCode('0x00').deploy(false)
		expect(deployed).toStrictEqual({ args: [false], abi: root.abi, bytecode: '0x6001' })
	})

	it('keeps event artifact metadata separate from the execution override', () => {
		const local = fixture().withCode('0x6003').withAddress(second)
		const filter = local.events.Saved({ strict: false, fromBlock: 0n, toBlock: 0n })
		expect(filter).toMatchObject({
			address: second,
			bytecode: '0x6001',
			deployedBytecode: '0x6002',
			strict: false,
			fromBlock: 0n,
			toBlock: 0n,
		})
		expect(filter).not.toHaveProperty('code')
		expect(local.events.Saved.deployedBytecode).toBe('0x6002')
	})

	it('keeps extracted creator closures bound to their source after rebinding', () => {
		const parent = fixture().withAddress(first).withCode('0xff')
		const { save } = parent.write
		const child = parent.withAddress(second).withCode('0x00')
		expect(child.write.save(true)).toMatchObject({ address: second, code: '0x00' })
		expect(save(false)).toMatchObject({ to: getAddress(first), code: '0xff', args: [false] })
	})

	it('retains the full error tail in source order after grouping functions', () => {
		const root = fixture()
		for (const action of [root.read.lookup(0n), root.write.save(false)]) {
			expect(action.abi.map((item) => item.name)).toEqual([action.functionName, 'Missing', 'Closed'])
			expect(action.humanReadableAbi).toHaveLength(1)
		}
	})

	it('does not expose internal action templates through mutable creator metadata', () => {
		const root = fixture()
		const before = root.write.clear()
		Reflect.set(root.write.clear.abi, 'length', 0)
		Reflect.set(root.write.clear.humanReadableAbi, 'length', 0)
		expect(root.write.clear()).toStrictEqual(before)
	})

	it('keeps extracted constructor parameter arrays independent across deployments', () => {
		const root = fixture()
		const deployment = root.deploy(false)
		Reflect.set(deployment.args, 0, true)
		expect(root.deploy(false).args).toEqual([false])
	})

	it('omits argument keys for zero-argument actions while preserving false values', () => {
		const root = fixture()
		expect(root.write.clear()).not.toHaveProperty('args')
		expect(root.write.save(false).args).toEqual([false])
	})

	it('accepts frozen JSON ABI arrays without appending generated metadata', () => {
		const abi = Object.freeze(fixture().abi)
		const root = createContract({ abi })
		expect(root.withAddress(first).read.lookup(2n).abi).toHaveLength(3)
		expect(abi).toHaveLength(7)
	})

	it('does not route fallback or receive entries to a named action', () => {
		const root = createContract({
			abi: [
				{ type: 'receive', stateMutability: 'payable' },
				{ type: 'fallback', stateMutability: 'nonpayable' },
			] as const,
		})
		expect([root.read, root.write, root.events]).toEqual([{}, {}, {}])
	})

	it('encodes the selected same-lane overload even when creator metadata describes a later declaration', () => {
		const root = createContract({
			humanReadableAbi: ['function pay(bool value)', 'function pay(uint256 amount) payable'] as const,
		})
		expect(root.write.pay.abi[0].stateMutability).toBe('payable')
		const action = root.write.pay(false)
		const data = encodeFunctionData(action)
		expect(decodeFunctionData({ abi: root.abi, data })).toEqual({ functionName: 'pay', args: [false] })
	})
})
