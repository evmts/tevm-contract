import { type Abi, type Address, formatAbi, type Hex, parseAbi } from '@tevm/utils'
import { assertType, describe, expect, expectTypeOf, it } from 'vitest'
import type { Contract } from './Contract.js'
import type { CreateContractParams } from './CreateContractParams.js'
import { createContract } from './createContract.js'
import { dummyAbi } from './test/fixtures.js'

describe(createContract.name, () => {
	const contract = createContract({
		humanReadableAbi: formatAbi(dummyAbi),
		name: 'DummyContract',
	})

	it('types normalized addresses consistently across both binding paths and action kinds', () => {
		const input = '0x6b175474e89094c44da98b954eedeac495271d0f'
		const checksum = '0x6B175474E89094C44Da98b954EedeAC495271d0F'
		const options = {
			name: 'Counter',
			humanReadableAbi: [
				'function get() view returns (uint256)',
				'function set(uint256 value)',
				'event ValueSet(uint256 value)',
			],
		} as const
		const unbound = createContract(options)
		const initial = createContract({ ...options, address: input })
		const rebound = unbound.withCode('0x00').withAddress(input)
		expectTypeOf(unbound.address).toEqualTypeOf<undefined>()
		expectTypeOf(unbound.read.get()).not.toHaveProperty('to')
		expectTypeOf(initial.address).toEqualTypeOf<Address>()
		expectTypeOf(initial.read.get().to).toEqualTypeOf<Address>()
		expectTypeOf(initial.write.set(1n).address).toEqualTypeOf<Address>()
		expectTypeOf(initial.events.ValueSet.address).toEqualTypeOf<Address>()
		expectTypeOf(rebound.address).toEqualTypeOf<Address>()
		expectTypeOf(rebound.read.get.address).toEqualTypeOf<Address>()
		expectTypeOf(rebound.write.set(1n).to).toEqualTypeOf<Address>()
		expectTypeOf(rebound.events.ValueSet({}).address).not.toExtend<typeof input>()
		expectTypeOf(initial.withCode('0x00').address).toEqualTypeOf<Address>()
		for (const bound of [initial, rebound]) {
			expect(bound.address).toBe(checksum)
			expect(bound.read.get().to).toBe(checksum)
			expect(bound.write.set(1n).address).toBe(checksum)
			expect(bound.events.ValueSet({}).address).toBe(checksum)
		}
	})

	it('should have correct name', () => {
		expect(contract.name).toBe('DummyContract')
	})

	it('accepts constructor arguments when the ABI is only known at runtime', () => {
		const abi: Abi = parseAbi(['constructor(uint256 value)'])
		const runtime = createContract({ abi, bytecode: '0x6001' })
		expect(runtime.deploy(42n)).toEqual({ args: [42n], bytecode: '0x6001', abi })
		expect(runtime.deploy()).toEqual({ bytecode: '0x6001', abi })
		const exact = createContract({ humanReadableAbi: ['constructor(uint256 value)'] as const })
		expectTypeOf(exact.deploy).parameters.toEqualTypeOf<[bigint]>()
		const noConstructor = createContract({ humanReadableAbi: ['function get() view'] as const })
		expectTypeOf(noConstructor.deploy).parameters.toEqualTypeOf<[]>()
	})

	it('types CreateContractParams without explicit type arguments', () => {
		const human: CreateContractParams = {
			name: 'ERC20',
			humanReadableAbi: [
				'function balanceOf(address owner) view returns (uint256)',
				'function transfer(address to, uint256 amount) returns (bool)',
			],
			address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
		}
		const json: CreateContractParams = {
			name: 'ERC20',
			abi: [
				{
					inputs: [{ name: 'owner', type: 'address' }],
					name: 'balanceOf',
					outputs: [{ type: 'uint256' }],
					stateMutability: 'view',
					type: 'function',
				},
			],
			address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
		}
		expect(human.humanReadableAbi).toHaveLength(2)
		expect(json.abi).toHaveLength(1)
	})

	it('should set deployedBytecode correctly', () => {
		const contractWithoutDeployedBytecode = createContract({
			humanReadableAbi: formatAbi(dummyAbi),
			name: 'DummyContract',
			bytecode: '0x420',
		})
		expect(contractWithoutDeployedBytecode.deployedBytecode).toBeUndefined()

		const contractWithDeployedBytecode = createContract({
			humanReadableAbi: formatAbi(dummyAbi),
			name: 'DummyContract',
			bytecode: '0x420',
			deployedBytecode: '0x69',
		})
		expect(contractWithDeployedBytecode.deployedBytecode).toBe('0x69')
	})

	it('should contain the ABI', () => {
		expect(contract.abi).toEqual(parseAbi(formatAbi(dummyAbi)))
	})

	it('preserves the anonymous flag in contract types emitted with a JSON ABI', () => {
		const abi = [
			{ type: 'event', name: 'Hidden', anonymous: true, inputs: [] },
			...parseAbi(['function get(uint256) view returns (string)', 'function set(string)', 'constructor(string)']),
		] as const
		type Generated = Contract<'Example', typeof abi>
		expectTypeOf<Generated['abi']>().toEqualTypeOf<typeof abi>()
		expectTypeOf<Generated['humanReadableAbi'][0]>().toEqualTypeOf<'event Hidden()'>()
		expectTypeOf<Generated['events']['Hidden']['abi'][0]['anonymous']>().toEqualTypeOf<true>()
		expectTypeOf<ReturnType<Generated['withAddress']>['abi']>().toEqualTypeOf<typeof abi>()
		expectTypeOf<ReturnType<Generated['withCode']>['abi']>().toEqualTypeOf<typeof abi>()
		const example = createContract({ name: 'Example', abi })
		expectTypeOf(example.events.Hidden.abi[0].anonymous).toEqualTypeOf<true>()
		const filter = example.events.Hidden({})
		expectTypeOf(filter.abi[0].anonymous).toEqualTypeOf<true>()
		expect(filter.abi).toEqual([abi[0]])
		expectTypeOf(example.read.get(1n).functionName).toEqualTypeOf<'get'>()
		expectTypeOf(example.write.set('value').functionName).toEqualTypeOf<'set'>()
		expectTypeOf<[string]>().not.toExtend<Parameters<typeof example.read.get>>()
		expectTypeOf<[bigint]>().not.toExtend<Parameters<typeof example.write.set>>()
		expectTypeOf(example.deploy).parameters.toEqualTypeOf<[string]>()
	})

	it('should generate human readable ABI', () => {
		expect(contract.humanReadableAbi).toBeDefined()
	})

	it('deploy should throw if bytecode is not provided', () => {
		expect(() =>
			createContract({
				humanReadableAbi: formatAbi(dummyAbi),
				name: 'DummyContract',
			}).deploy(),
		).toThrowErrorMatchingInlineSnapshot('[Error: Bytecode is required to generate deploy data]')
	})

	it('should contain deploy', () => {
		expect(
			createContract({ humanReadableAbi: formatAbi(dummyAbi), name: 'DummyContract', bytecode: '0x420' }).deploy(),
		).toMatchInlineSnapshot(`
			{
			  "abi": [
			    {
			      "inputs": [
			        {
			          "name": "str",
			          "type": "string",
			        },
			        {
			          "name": "num",
			          "type": "uint256",
			        },
			      ],
			      "name": "exampleWrite",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "payable",
			      "type": "function",
			    },
			    {
			      "inputs": [
			        {
			          "name": "str",
			          "type": "string",
			        },
			      ],
			      "name": "overloadedWrite",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "payable",
			      "type": "function",
			    },
			    {
			      "inputs": [],
			      "name": "overloadedWrite",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "payable",
			      "type": "function",
			    },
			    {
			      "inputs": [
			        {
			          "name": "str",
			          "type": "string",
			        },
			        {
			          "name": "num",
			          "type": "uint256",
			        },
			      ],
			      "name": "exampleRead",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "pure",
			      "type": "function",
			    },
			    {
			      "inputs": [],
			      "name": "exampleReadNoArgs",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "pure",
			      "type": "function",
			    },
			    {
			      "inputs": [
			        {
			          "name": "str",
			          "type": "string",
			        },
			      ],
			      "name": "overloadedRead",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "pure",
			      "type": "function",
			    },
			    {
			      "inputs": [],
			      "name": "overloadedRead",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "pure",
			      "type": "function",
			    },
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
			  ],
			  "bytecode": "0x420",
			}
		`)
		expect(
			createContract({
				humanReadableAbi: ['constructor(uint256 num) payable'] as const,
				bytecode: '0x420',
			} as const).deploy(20n),
		).toMatchInlineSnapshot(`
			{
			  "abi": [
			    {
			      "inputs": [
			        {
			          "name": "num",
			          "type": "uint256",
			        },
			      ],
			      "stateMutability": "payable",
			      "type": "constructor",
			    },
			  ],
			  "args": [
			    20n,
			  ],
			  "bytecode": "0x420",
			}
		`)
	})

	it('should contain read', () => {
		// see ./read for more tests
		expect(contract.read).toMatchInlineSnapshot(`
			{
			  "exampleRead": [Function],
			  "exampleReadNoArgs": [Function],
			  "overloadedRead": [Function],
			}
		`)
	})

	it('should contain write', () => {
		// see ./write for more tests
		expect(contract.write).toMatchInlineSnapshot(`
			{
			  "exampleWrite": [Function],
			  "overloadedWrite": [Function],
			}
		`)
	})

	it('should contain events', () => {
		// see ./events for more tests
		expect(contract.events).toMatchInlineSnapshot(`
			{
			  "exampleEvent": [Function],
			}
		`)
	})

	it('should be able to read write and event with an address', () => {
		expect(contract.withAddress(`0x${'a'.repeat(40)}`).write.exampleWrite('hello', 2n)).toMatchInlineSnapshot(`
			{
			  "abi": [
			    {
			      "inputs": [
			        {
			          "name": "str",
			          "type": "string",
			        },
			        {
			          "name": "num",
			          "type": "uint256",
			        },
			      ],
			      "name": "exampleWrite",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "payable",
			      "type": "function",
			    },
			  ],
			  "address": "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa",
			  "args": [
			    "hello",
			    2n,
			  ],
			  "functionName": "exampleWrite",
			  "humanReadableAbi": [
			    "function exampleWrite(string str, uint256 num) payable returns (string)",
			  ],
			  "to": "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa",
			}
		`)
		expect(contract.withAddress(`0x${'a'.repeat(40)}`).read.exampleRead('hello', 2n)).toMatchInlineSnapshot(`
			{
			  "abi": [
			    {
			      "inputs": [
			        {
			          "name": "str",
			          "type": "string",
			        },
			        {
			          "name": "num",
			          "type": "uint256",
			        },
			      ],
			      "name": "exampleRead",
			      "outputs": [
			        {
			          "type": "string",
			        },
			      ],
			      "stateMutability": "pure",
			      "type": "function",
			    },
			  ],
			  "address": "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa",
			  "args": [
			    "hello",
			    2n,
			  ],
			  "functionName": "exampleRead",
			  "humanReadableAbi": [
			    "function exampleRead(string str, uint256 num) pure returns (string)",
			  ],
			  "to": "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa",
			}
		`)
		expect(contract.withAddress(`0x${'a'.repeat(40)}`).events.exampleEvent({})).toMatchInlineSnapshot(`
			{
			  "abi": [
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
			  ],
			  "address": "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa",
			  "bytecode": undefined,
			  "deployedBytecode": undefined,
			  "eventName": "exampleEvent",
			  "humanReadableAbi": [
			    "event exampleEvent(string data)",
			  ],
			}
		`)
	})

	it('should throw if no abi or humanReadableAbi is provided', () => {
		// The published @tevm/errors package appends its own version to the message,
		// so assert the stable contract instead of coupling this package to that version.
		expect(() => createContract({ name: 'ContractWithConstructor' } as any)).toThrow(
			'Must provide either humanReadableAbi or abi',
		)
	})

	it('should optionally take an abi rather than a humanReadableAbi', () => {
		const contract = createContract({
			name: 'ContractWithConstructor',
			bytecode: '0x123456',
			abi: [
				{
					constant: true,
					inputs: [],
					name: 'name',
					outputs: [
						{
							name: '',
							type: 'string',
						},
					],
					payable: false,
					stateMutability: 'view',
					type: 'function',
				},
			] as const,
		})
		assertType<
			Contract<
				'ContractWithConstructor',
				readonly ['function name() view returns (string)'],
				undefined,
				Hex,
				undefined,
				undefined
			>
		>(contract)
		expect(contract.read.name()).toEqual({
			abi: [
				{
					constant: true,
					inputs: [],
					name: 'name',
					outputs: [
						{
							name: '',
							type: 'string',
						},
					],
					payable: false,
					stateMutability: 'view',
					type: 'function',
				},
			],
			functionName: 'name',
			humanReadableAbi: ['function name() view returns (string)'],
		})
	})

	it('should contain withCode method', () => {
		const contract = createContract({
			humanReadableAbi: formatAbi(dummyAbi),
			name: 'DummyContract',
		})
		expect(contract.withCode).toBeDefined()
		expect(typeof contract.withCode).toBe('function')
	})

	it('should update code properties with withCode method', () => {
		const contract = createContract({
			humanReadableAbi: formatAbi(dummyAbi),
			name: 'DummyContract',
		})
		const updatedContract = contract.withCode('0xabcdef')
		expect(updatedContract.code).toBe('0xabcdef')
	})

	it('preserves ABI partitions, overloaded actions, events, and metadata across withAddress and withCode', () => {
		const address = `0x${'11'.repeat(20)}` as const
		const contract = createContract({
			abi: dummyAbi,
			name: 'DummyContract',
			bytecode: '0x6001',
			deployedBytecode: '0x6002',
		})

		// Unconfigured contract omits address/to and omits args when none are passed.
		const bareRead = contract.read.exampleReadNoArgs()
		expect(bareRead).not.toHaveProperty('args')
		expect(bareRead).not.toHaveProperty('address')
		expect(bareRead).not.toHaveProperty('to')
		expect(contract.read.overloadedRead().abi.filter((entry) => entry.type === 'function')).toHaveLength(2)
		expect(contract.write.overloadedWrite().abi.filter((entry) => entry.type === 'function')).toHaveLength(2)
		expect(contract.write.overloadedWrite()).not.toHaveProperty('args')
		expect(contract.events.exampleEvent({})).toMatchObject({
			eventName: 'exampleEvent',
			bytecode: '0x6001',
			deployedBytecode: '0x6002',
		})

		// withAddress and withCode preserve parsed ABI/metadata and propagate to read/write/event creators.
		const addressed = contract.withAddress(address)
		const withCode = addressed.withCode('0x6003')
		expect(addressed.abi).toBe(contract.abi)
		expect(addressed.humanReadableAbi).toBe(contract.humanReadableAbi)
		expect(withCode.address).toBe(address)
		expect(withCode.code).toBe('0x6003')
		expect(withCode.read.exampleRead('hi', 1n)).toMatchObject({
			address,
			to: address,
			code: '0x6003',
			args: ['hi', 1n],
		})
		expect(withCode.write.exampleWrite('hi', 2n)).toMatchObject({
			address,
			to: address,
			code: '0x6003',
			args: ['hi', 2n],
		})
		expect(withCode.events.exampleEvent({})).toMatchObject({
			address,
			eventName: 'exampleEvent',
			bytecode: '0x6001',
			deployedBytecode: '0x6002',
		})

		// The reverse order keeps the latest code, and creators expose the binding before invocation.
		const codeFirst = contract.withCode('0x6004').withCode('0x6003').withAddress(address)
		expect(codeFirst.address).toBe(address)
		expect(codeFirst.code).toBe('0x6003')
		for (const bound of [withCode, codeFirst]) {
			const binding = { address, to: address, code: '0x6003' }
			expect({ ...bound.read.exampleRead }).toMatchObject(binding)
			expect({ ...bound.write.exampleWrite }).toMatchObject(binding)
			expect(bound.read.exampleRead('hi', 1n)).toMatchObject(binding)
			expect(bound.write.exampleWrite('hi', 2n)).toMatchObject(binding)
		}

		// Mutating one returned action does not leak into subsequent calls.
		const firstWrite = withCode.write.overloadedWrite('a') as unknown as { functionName: string; abi: unknown[] }
		firstWrite.functionName = 'mutated'
		firstWrite.abi.length = 0
		const secondWrite = withCode.write.overloadedWrite('b')
		expect(secondWrite.functionName).toBe('overloadedWrite')
		expect(secondWrite.abi).toHaveLength(2)
		expect(contract.address).toBeUndefined()
	})

	it('checksum-normalizes lowercase addresses and rejects invalid addresses at construction and in withAddress', () => {
		const contract = createContract({
			abi: dummyAbi,
			name: 'DummyContract',
		})
		const lowercaseAddress = '0x6b175474e89094c44da98b954eedeac495271d0f' as const
		const checksummed = contract.withAddress(lowercaseAddress)

		expect(checksummed.address).toBe('0x6B175474E89094C44Da98b954EedeAC495271d0F')
		expect(checksummed.read.exampleReadNoArgs().to).toBe('0x6B175474E89094C44Da98b954EedeAC495271d0F')
		expect(contract.address).toBeUndefined()
		expect(() => contract.withAddress('0xnot-an-address' as never)).toThrow()

		const constructed = createContract({ abi: dummyAbi, name: 'DummyContract', address: lowercaseAddress })
		expect(constructed.address).toBe(checksummed.address)
		expect(constructed.read.exampleReadNoArgs().to).toBe(checksummed.address)
		expect(() => createContract({ abi: dummyAbi, address: '0xnot-an-address' as never })).toThrow()
	})

	it('validates bytecode presence and optional constructor args in deploy', () => {
		const withoutBytecode = createContract({
			abi: dummyAbi,
			name: 'NoBytecode',
		})
		expect(() => withoutBytecode.deploy()).toThrow('Bytecode is required to generate deploy data')

		const withBytecode = createContract({
			abi: dummyAbi,
			name: 'WithBytecode',
			bytecode: '0x6001',
		})
		expect(withBytecode.deploy()).toEqual({ bytecode: '0x6001', abi: dummyAbi })
		expect(withBytecode.deploy()).not.toHaveProperty('args')

		const withConstructor = createContract({
			humanReadableAbi: ['constructor(string label, uint256 count)'] as const,
			name: 'WithConstructor',
			bytecode: '0x6001',
		})
		expect(withConstructor.deploy('arg1', 42n)).toEqual({
			args: ['arg1', 42n],
			bytecode: '0x6001',
			abi: withConstructor.abi,
		})
	})

	it('isolates returned read and event action metadata arrays from caller mutations', () => {
		const contract = createContract({
			abi: dummyAbi,
			name: 'DummyContract',
		})

		const firstRead = contract.read.exampleReadNoArgs() as unknown as {
			abi: unknown[]
			humanReadableAbi: string[]
		}
		firstRead.abi.length = 0
		firstRead.humanReadableAbi.length = 0
		const secondRead = contract.read.exampleReadNoArgs()
		expect(secondRead.abi.length).toBeGreaterThan(0)
		expect(secondRead.humanReadableAbi.length).toBeGreaterThan(0)

		const firstEvent = contract.events.exampleEvent({}) as unknown as {
			abi: unknown[]
			humanReadableAbi: string[]
		}
		firstEvent.abi.length = 0
		firstEvent.humanReadableAbi.length = 0
		const secondEvent = contract.events.exampleEvent({})
		expect(secondEvent.abi).toHaveLength(1)
		expect(secondEvent.humanReadableAbi).toHaveLength(1)
	})
})
