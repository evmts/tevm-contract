import { decodeFunctionResult, encodeAbiParameters, encodeFunctionData } from 'viem'
import { describe, expect, expectTypeOf, it } from 'vitest'
import { AdvancedContract, ERC20, ERC721, ErrorContract, SimpleContract } from '../index.js'

const owner = '0x0000000000000000000000000000000000000001'
const operator = '0x0000000000000000000000000000000000000002'
const token = '0x0000000000000000000000000000000000000003'

describe('token interface compatibility', () => {
	it('keeps the shared balanceOf selector compatible across token standards', () => {
		const expected = `0x70a08231${'0'.repeat(63)}1`
		expect(encodeFunctionData(ERC20.read.balanceOf(owner))).toBe(expected)
		expect(encodeFunctionData(ERC721.read.balanceOf(owner))).toBe(expected)
	})

	it('distinguishes fungible and NFT transfer logs by indexing of their third field', () => {
		const fungible = ERC20.events.Transfer.abi[0].inputs
		const collectible = ERC721.events.Transfer.abi[0].inputs
		expect(fungible.map((input) => 'indexed' in input && input.indexed)).toEqual([true, true, false])
		expect(collectible.map((input) => input.indexed)).toEqual([true, true, true])
	})

	it('decodes the fungible approval result while the NFT approval has no return value', () => {
		const approval = ERC20.write.approve(operator, 20n)
		const data = encodeAbiParameters([{ type: 'bool' }], [true])
		expect(decodeFunctionResult({ abi: approval.abi, functionName: approval.functionName, data })).toBe(true)
		expect(ERC721.write.approve.abi[0].outputs).toEqual([])
	})

	it('exposes the delegated spender and owner in allowance order independently of the token address', () => {
		const action = ERC20.withAddress(token).read.allowance(owner, operator)
		expect(action.to).toBe(token)
		expect(action.args).toEqual([owner, operator])
		expect(action.abi[0].inputs.map((input) => input.name)).toEqual(['owner', 'spender'])
	})

	it('decodes decimals as a small integer and supply as a bigint', () => {
		const data = encodeAbiParameters([{ type: 'uint256' }], [18n])
		expect(decodeFunctionResult({ ...ERC20.read.decimals(), data })).toBe(18)
		expect(decodeFunctionResult({ ...ERC20.read.totalSupply(), data })).toBe(18n)
	})

	it('omits minting and burning from the supplied token fixtures', () => {
		for (const contract of [ERC20, ERC721]) {
			expect(contract.write).not.toHaveProperty('mint')
			expect(contract.write).not.toHaveProperty('burn')
		}
	})

	it('keeps ERC721 receiver data mandatory for the four-argument overload even when empty', () => {
		const plain = ERC721.write.safeTransferFrom(owner, operator, 0n)
		const withData = ERC721.write.safeTransferFrom(owner, operator, 0n, '0x')
		expect(encodeFunctionData(plain).slice(0, 10)).toBe('0x42842e0e')
		expect(encodeFunctionData(withData).slice(0, 10)).toBe('0xb88d4fde')
		expect(withData.args).toEqual([owner, operator, 0n, '0x'])
	})

	it('exposes account-wide operator revocation separately from token-specific approvals', () => {
		const revoke = ERC721.write.setApprovalForAll(operator, false)
		expect(revoke.args).toEqual([operator, false])
		expect(revoke.abi[0].inputs.map((input) => input.type)).toEqual(['address', 'bool'])
		expect(ERC721.write.approve.abi[0].inputs.map((input) => input.type)).toEqual(['address', 'uint256'])
	})

	it('accepts a four-byte interface identifier and rejects a full word during encoding', () => {
		expect(encodeFunctionData(ERC721.read.supportsInterface('0x80ac58cd'))).toBe(`0x01ffc9a780ac58cd${'0'.repeat(56)}`)
		expect(() => encodeFunctionData(ERC721.read.supportsInterface(`0x${'ff'.repeat(32)}`))).toThrow()
	})

	it('keeps token-specific errors local to each transferFrom action despite a shared signature', () => {
		const erc20 = ERC20.write.transferFrom(owner, operator, 1n)
		const erc721 = ERC721.write.transferFrom(owner, operator, 1n)
		expect(encodeFunctionData(erc20)).toEqual(encodeFunctionData(erc721))
		expect(erc20.abi.slice(1).every((item) => item.name.startsWith('ERC20'))).toBe(true)
		expect(erc721.abi.slice(1).every((item) => item.name.startsWith('ERC721'))).toBe(true)
		expect(erc20.abi).toHaveLength(7)
		expect(erc721.abi).toHaveLength(9)
	})
})

describe('execution fixture interfaces', () => {
	it('routes the two math helper operations to writes despite their uint return values', () => {
		for (const name of ['callMathHelper', 'delegateCallMathHelper'] as const) {
			expect(Object.hasOwn(AdvancedContract.read, name)).toBe(false)
			expect(AdvancedContract.write[name].abi[0]).toMatchObject({
				stateMutability: 'nonpayable',
				outputs: [{ type: 'uint256' }],
			})
		}
	})

	it('uses compatible aggregate field types for constructor, setter, getter and notification', () => {
		const [initializer] = AdvancedContract.abi
		const fields = initializer.inputs.map((input) => input.type)
		expect(fields).toEqual(['uint256', 'bool', 'string', 'address'])
		expect(AdvancedContract.write.setAllValues.abi[0].inputs.map((input) => input.type)).toEqual(fields)
		expect(AdvancedContract.read.getAllValues.abi[0].outputs.map((output) => output.type)).toEqual(fields)
		expect(AdvancedContract.events.AllValuesSet.abi[0].inputs.map((input) => input.type)).toEqual(fields)
	})

	it('decodes mixed static and dynamic return values from the getter action alone', () => {
		const data = encodeAbiParameters(
			[{ type: 'uint256' }, { type: 'bool' }, { type: 'string' }, { type: 'address' }],
			[0n, false, 'π', owner],
		)
		expect(decodeFunctionResult({ ...AdvancedContract.read.getAllValues(), data })).toEqual([0n, false, 'π', owner])
	})

	it('keeps every failure trigger callable without arguments or an artificial error action', () => {
		const triggers = Object.values(ErrorContract.write)
		expect(triggers).toHaveLength(13)
		for (const trigger of triggers) {
			expect(trigger()).not.toHaveProperty('args')
			expect(trigger.abi[0].type).toBe('function')
			expect(trigger.abi[0].outputs).toEqual([])
		}
		expect(ErrorContract.read).toEqual({})
		expect(ErrorContract.events).toEqual({})
	})

	it('retains named custom error fields for consumers displaying revert diagnostics', () => {
		const action = ErrorContract.write.revertWithCustomErrorMultipleParams()
		expect(action.abi.find((item) => item.name === 'ErrorWithMultipleParams')).toMatchObject({
			inputs: [
				{ name: 'message', type: 'string' },
				{ name: 'hash', type: 'bytes32' },
				{ name: 'users', type: 'address[]' },
			],
		})
	})

	it('keeps the counter constructor and setter typed for the full uint256 range', () => {
		const max = (1n << 256n) - 1n
		expectTypeOf(SimpleContract.deploy).parameters.toEqualTypeOf<[bigint]>()
		expect(SimpleContract.deploy(max).args).toEqual([max])
		expect(encodeFunctionData(SimpleContract.write.set(max))).toBe(`0x60fe47b1${'f'.repeat(64)}`)
		expect(() => encodeFunctionData(SimpleContract.write.set(max + 1n))).toThrow()
	})
})
