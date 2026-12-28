import { InvalidParamsError } from '@tevm/errors'
import { type Abi, parseAbi } from '@tevm/utils'
import { describe, expect, expectTypeOf, it } from 'vitest'
import type { CreateContractParams } from './CreateContractParams.js'
import { createContract } from './createContract.js'

describe('contract definition boundaries', () => {
	it('rejects conflicting ABI sources in the public parameter type', () => {
		type Conflict = { abi: readonly []; humanReadableAbi: readonly ['function ping()'] }
		expectTypeOf<Conflict>().not.toExtend<CreateContractParams>()
	})

	it('requires a source even if a consumer has all three forms of bytecode', () => {
		type Artifacts = { bytecode: '0x01'; code: '0x02'; deployedBytecode: '0x03' }
		expectTypeOf<Artifacts>().not.toExtend<CreateContractParams>()
	})

	it('reports a typed missing-source error to JavaScript callers', () => {
		expect(() => Reflect.apply(createContract, undefined, [{ name: 'Missing' }])).toThrow(InvalidParamsError)
	})

	it('fails creation if a later human-readable declaration cannot be parsed', () => {
		const signatures: string[] = ['function first() view', 'not an ABI declaration']
		expect(() => createContract({ humanReadableAbi: signatures })).toThrow()
	})

	it('supports bytecode-only deployment artifacts with an explicit empty JSON ABI', () => {
		const abi: Abi = []
		const empty = createContract({ abi, bytecode: '0x6000' })
		expect(empty.deploy()).toStrictEqual({ abi: [], bytecode: '0x6000' })
		expect(empty.humanReadableAbi).toEqual([])
	})

	it('preserves error-only ABIs for consumers without inventing callable entries', () => {
		const contract = createContract({ humanReadableAbi: ['error Offline()'] as const })
		expect(contract.abi).toEqual([{ type: 'error', name: 'Offline', inputs: [] }])
		expect([contract.read, contract.write, contract.events]).toEqual([{}, {}, {}])
	})

	it('retains the original human signatures when the parsed types are canonicalized', () => {
		const signatures = ['function size(uint count) view returns (int)'] as const
		const contract = createContract({ humanReadableAbi: signatures })
		expect(contract.humanReadableAbi).toEqual(signatures)
		expect(contract.read.size.humanReadableAbi).toEqual(['function size(uint256 count) view returns (int256)'])
	})

	it('resolves a named struct into components without exposing the declaration as an action', () => {
		const contract = createContract({
			humanReadableAbi: ['struct Row { address owner; uint256 amount; }', 'function save(Row row)'] as const,
		})
		expect(contract.abi).toHaveLength(1)
		expect(contract.write.save.abi[0].inputs).toMatchObject([
			{
				type: 'tuple',
				name: 'row',
				components: [
					{ name: 'owner', type: 'address' },
					{ name: 'amount', type: 'uint256' },
				],
			},
		])
	})

	it('keeps internal compiler annotations in the JSON action ABI after binding', () => {
		const item = {
			type: 'function',
			name: 'owner',
			inputs: [],
			outputs: [{ type: 'address', internalType: 'contract Registry' }],
			stateMutability: 'view',
		} as const
		const setter = {
			type: 'function',
			name: 'setOwner',
			inputs: item.outputs,
			outputs: [],
			stateMutability: 'nonpayable',
		} as const
		const denied = { type: 'error', name: 'Denied', inputs: item.outputs } as const
		const abi = [item, setter, denied] as const
		const address = '0x0000000000000000000000000000000000000001'
		const contract = createContract({ abi, bytecode: '0x60' }).withAddress(address).withCode('0x00')
		const read = contract.read.owner()
		const write = contract.write.setOwner(address)
		expectTypeOf(contract.abi).toEqualTypeOf<typeof abi>()
		expectTypeOf(contract.deploy().abi).toEqualTypeOf<typeof abi>()
		expectTypeOf(contract.read.owner.abi[0]).toEqualTypeOf<typeof item>()
		expectTypeOf(contract.write.setOwner.abi[0]).toEqualTypeOf<typeof setter>()
		expectTypeOf(read.abi[0]).toEqualTypeOf<typeof item>()
		expectTypeOf(write.abi[0]).toEqualTypeOf<typeof setter>()
		expectTypeOf<(typeof write.abi)[number]>().toEqualTypeOf<typeof setter | typeof denied>()
		expectTypeOf<[bigint]>().not.toExtend<Parameters<typeof contract.write.setOwner>>()
		expect(read.abi).toEqual([item, denied])
		expect(write.abi).toEqual([setter, denied])
		expect(contract.read.owner.humanReadableAbi).toEqual(['function owner() view returns (address)'])
	})

	it('preserves anonymous positional parameters in human and JSON representations', () => {
		const contract = createContract({
			humanReadableAbi: ['function pair(bytes32,bool) pure returns (uint256)'] as const,
		})
		const [entry] = contract.read.pair.abi
		expect(entry.inputs).toStrictEqual([{ type: 'bytes32' }, { type: 'bool' }])
		expect(contract.read.pair.humanReadableAbi).toEqual(['function pair(bytes32, bool) pure returns (uint256)'])
	})

	it('keeps the order of named return parameters when formatting a JSON ABI', () => {
		const contract = createContract({
			abi: [
				{
					type: 'function',
					name: 'status',
					inputs: [],
					outputs: [
						{ type: 'bool', name: 'active' },
						{ type: 'uint256', name: 'since' },
					],
					stateMutability: 'view',
				},
			] as const,
		})
		expect(contract.humanReadableAbi).toEqual(['function status() view returns (bool active, uint256 since)'])
	})

	it('exposes a function and an event with the same identifier in independent namespaces', () => {
		const contract = createContract({
			humanReadableAbi: ['function Change(bool active)', 'event Change(bool indexed active)'] as const,
		})
		expect(contract.write.Change(false).abi).toMatchObject([{ type: 'function' }])
		expect(contract.events.Change().abi).toMatchObject([{ type: 'event' }])
	})

	it('retains both error overloads even when a callable shares their name', () => {
		const contract = createContract({
			humanReadableAbi: ['error Check()', 'function Check() view', 'error Check(uint256 reason)'] as const,
		})
		expect(contract.read.Check().abi).toMatchObject([
			{ type: 'function' },
			{ type: 'error', inputs: [] },
			{ type: 'error', inputs: [{ type: 'uint256' }] },
		])
	})

	it('does not let a method named deploy shadow the constructor builder', () => {
		const contract = createContract({
			humanReadableAbi: ['constructor(string label)', 'function deploy(bool enabled)'] as const,
			bytecode: '0x60',
		})
		expect(contract.deploy('first').args).toEqual(['first'])
		expect(contract.write.deploy(false)).toMatchObject({ functionName: 'deploy', args: [false] })
	})

	it('keeps a payable constructor in the deployment ABI and outside the write table', () => {
		const abi = [{ type: 'constructor', stateMutability: 'payable', inputs: [{ type: 'uint256' }] }] as const
		const contract = createContract({ abi, bytecode: '0x01' })
		expect(contract.deploy(1n)).toEqual({ abi, bytecode: '0x01', args: [1n] })
		expect(contract.write).toEqual({})
	})

	it('keeps fallback and receive declarations in the full deployment payload', () => {
		const abi = [
			{ type: 'receive', stateMutability: 'payable' },
			{ type: 'fallback', stateMutability: 'nonpayable' },
			...parseAbi(['function run()']),
		] as const
		const contract = createContract({ abi, bytecode: '0x01' })
		expect(contract.deploy().abi).toEqual(abi)
		expect(contract.write.run().abi).toEqual([abi[2]])
	})

	it('retains source interleaving in the full ABI even when the call ABI is grouped', () => {
		const signatures = [
			'function find(string label) view returns (bool)',
			'event Found(uint256 id)',
			'error Missing()',
			'function find(uint256 id) view returns (bool)',
		] as const
		const contract = createContract({ humanReadableAbi: signatures, bytecode: '0x60' })
		const [byLabel, , missing, byId] = parseAbi(signatures)
		expect(contract.read.find(1n).abi).toEqual([byLabel, byId, missing])
		expect(contract.deploy().abi).toEqual(parseAbi(signatures))
	})
})
