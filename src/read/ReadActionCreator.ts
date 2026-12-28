import type { Abi, Address, Hex } from '@tevm/utils'
import type { JsonAbi } from '../abi.js'
import type { FunctionActionCreator } from '../FunctionActionCreator.js'

/**
 * Utility type to get the value type of an object.
 * @template T - The object type.
 */
export type ValueOf<T> = T[keyof T]

/**
 * A mapping of view and pure contract methods to action creators.
 * This type provides a way to create type-safe read actions for contract methods.
 *
 * @template TSourceAbi - The JSON or human-readable ABI of the contract.
 * @template TAddress - The address of the contract (optional).
 * @template TCode - The runtime bytecode of the contract (optional).
 * @template TAddressArgs - Additional arguments for the address (derived from TAddress).
 *
 * @example
 * ```typescript
 * import { createContract } from '@tevm/contract'
 *
 * const Token = createContract({
 *   humanReadableAbi: ['function balanceOf(address account) view returns (uint256)'],
 *   address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
 * })
 *
 * const balanceAction = Token.read.balanceOf(
 *   '0x0000000000000000000000000000000000000001',
 * )
 * ```
 */
export type ReadActionCreator<
	TSourceAbi extends Abi | readonly string[],
	TAddress extends Address | undefined,
	TCode extends Hex | undefined,
	// We have address and to so we support both tevm and viem natively
	TAddressArgs = TAddress extends undefined ? {} : { address: TAddress; to: TAddress },
> = FunctionActionCreator<JsonAbi<TSourceAbi>, 'pure' | 'view', TCode, TAddressArgs>
