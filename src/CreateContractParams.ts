import type { Abi, Address, FormatAbi, Hex, ParseAbi } from '@tevm/utils'
import type { Contract } from './Contract.js'

/**
 * Parameters for creating a {@link Contract} instance.
 * This type allows for two mutually exclusive ways of specifying the ABI:
 * either as a human-readable ABI or as a JSON ABI.
 *
 * @typeParam TName - The name of the contract (optional)
 * @typeParam TAbi - The ABI type (either string[] for human readable or Abi for JSON)
 * @typeParam TAddress - The contract address type (optional)
 * @typeParam TBytecode - The contract creation bytecode type (optional)
 * @typeParam TDeployedBytecode - The deployed bytecode type (optional)
 * @typeParam TCode - The runtime bytecode type (optional)
 *
 * @see {@link createContract}
 *
 * @example
 * Using human-readable ABI:
 * ```typescript
 * import type { CreateContractParams } from '@tevm/contract'
 *
 * const params: CreateContractParams = {
 *   name: 'ERC20',
 *   humanReadableAbi: [
 *     'function balanceOf(address owner) view returns (uint256)',
 *     'function transfer(address to, uint256 amount) returns (bool)',
 *   ],
 *   address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
 * }
 * ```
 *
 * @example
 * Using JSON ABI:
 * ```typescript
 * import type { CreateContractParams } from '@tevm/contract'
 *
 * const params: CreateContractParams = {
 *   name: 'ERC20',
 *   abi: [
 *     {
 *       "inputs": [{"name": "owner", "type": "address"}],
 *       "name": "balanceOf",
 *       "outputs": [{"type": "uint256"}],
 *       "stateMutability": "view",
 *       "type": "function"
 *     },
 *   ],
 *   address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
 * }
 * ```
 *
 * @throws {InvalidParamsError} The `createContract` implementation throws if neither ABI form
 * is supplied by untyped JavaScript.
 * @throws {InvalidAddressError} The `createContract` implementation throws if `address` is invalid.
 */
export type CreateContractParams<
	TName extends string | undefined = string | undefined,
	TAbi extends readonly string[] | Abi = readonly string[] | Abi,
	TAddress extends undefined | Address = undefined | Address,
	TBytecode extends undefined | Hex = undefined | Hex,
	TDeployedBytecode extends undefined | Hex = undefined | Hex,
	TCode extends undefined | Hex = undefined | Hex,
> =
	| {
			/** Optional name of the contract */
			name?: TName
			/** Human-readable ABI of the contract */
			humanReadableAbi: TAbi extends readonly string[] ? TAbi : FormatAbi<TAbi>
			abi?: never
			/** Optional address of the deployed contract */
			address?: TAddress
			/** Optional creation bytecode of the contract */
			bytecode?: TBytecode
			/** Optional deployed bytecode of the contract */
			deployedBytecode?: TDeployedBytecode
			/** Optional runtime bytecode of the contract */
			code?: TCode
	  }
	| {
			/** Optional name of the contract */
			name?: TName
			humanReadableAbi?: never
			/** JSON ABI of the contract */
			abi: TAbi extends readonly string[] ? ParseAbi<TAbi> : TAbi extends Abi ? TAbi : never
			/** Optional address of the deployed contract */
			address?: TAddress
			/** Optional creation bytecode of the contract */
			bytecode?: TBytecode
			/** Optional deployed bytecode of the contract */
			deployedBytecode?: TDeployedBytecode
			/** Optional runtime bytecode of the contract */
			code?: TCode
	  }
