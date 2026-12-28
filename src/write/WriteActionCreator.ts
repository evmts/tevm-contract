import type { Abi, Address, Hex } from '@tevm/utils'
import type { JsonAbi } from '../abi.js'
import type { FunctionActionCreator } from '../FunctionActionCreator.js'

/**
 * Utility type to get the value type of an object.
 * @template T - The object type.
 */
export type ValueOf<T> = T[keyof T]

/**
 * A mapping of payable and nonpayable contract methods to action creators.
 * This type provides a way to create type-safe write actions for contract methods.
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
 *   humanReadableAbi: ['function transfer(address to, uint256 amount) returns (bool)'],
 *   address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
 * })
 *
 * const transferAction = Token.write.transfer(
 *   '0x0000000000000000000000000000000000000001',
 *   1000n,
 * )
 * ```
 */
export type WriteActionCreator<
	TSourceAbi extends Abi | readonly string[],
	TAddress extends Address | undefined,
	TCode extends Hex | undefined,
	// We have address and to so we support both tevm and viem natively
	TAddressArgs = TAddress extends undefined ? {} : { address: TAddress; to: TAddress },
> = FunctionActionCreator<JsonAbi<TSourceAbi>, 'payable' | 'nonpayable', TCode, TAddressArgs>
