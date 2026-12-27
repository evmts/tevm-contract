import type { Abi, Address, EncodeDeployDataParameters, FormatAbi, Hex, ParseAbi } from '@tevm/utils'
import type { EventActionCreator } from './event/EventActionCreator.js'
import type { ReadActionCreator } from './read/ReadActionCreator.js'
import type { WriteActionCreator } from './write/WriteActionCreator.js'

type HumanReadableAbi<TAbi extends Abi | readonly string[]> = TAbi extends readonly string[] ? TAbi : FormatAbi<TAbi>
type JsonAbi<TAbi extends Abi | readonly string[]> = TAbi extends readonly string[] ? ParseAbi<TAbi> : TAbi

/**
 * Represents a specific contract with its ABI and optional bytecode.
 * Contracts provide type-safe interfaces for interacting with smart contracts,
 * including read and write methods, event filtering, and deployment.
 *
 * @template TName - The name of the contract
 * @template TAbi - The JSON or human-readable ABI of the contract
 * @template TAddress - The address of the contract (optional)
 * @template TBytecode - The creation bytecode of the contract (optional)
 * @template TDeployedBytecode - The deployed bytecode of the contract (optional)
 * @template TCode - The runtime bytecode of the contract (optional)
 *
 * @example
 * Creating and using a Contract instance:
 * ```typescript
 * import { createContract } from '@tevm/contract'
 * import { createMemoryClient } from 'tevm'
 *
 * const client = createMemoryClient()
 * await client.tevmReady()
 *
 * const MyContract = createContract({
 *   name: 'MyToken',
 *   humanReadableAbi: [
 *     'function balanceOf(address account) view returns (uint256)',
 *     'function transfer(address to, uint256 amount) returns (bool)',
 *     'event Transfer(address indexed from, address indexed to, uint256 value)'
 *   ],
 *   address: '0x1234567890123456789012345678901234567890'
 * })
 *
 * // Read contract state
 * const { data: balance } = await client.tevmContract(
 *   MyContract.read.balanceOf('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')
 * )
 *
 * // Write to contract
 * const result = await client.tevmContract(
 *   MyContract.write.transfer('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', 1000n)
 * )
 *
 * // Create event filter
 * const logs = await client.getContractEvents(
 *   MyContract.events.Transfer({ fromBlock: 'latest' })
 * )
 * ```
 *
 * @example
 * Using with other libraries:
 * ```typescript
 * import { createContract } from '@tevm/contract'
 * import { createPublicClient, http } from 'viem'
 * import { mainnet } from 'viem/chains'
 *
 * const MyContract = createContract({
 *   humanReadableAbi: ['function balanceOf(address account) view returns (uint256)'],
 *   address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
 * })
 *
 * const client = createPublicClient({
 *   chain: mainnet,
 *   transport: http()
 * })
 *
 * const balance = await client.readContract(
 *   MyContract.read.balanceOf('0x0000000000000000000000000000000000000001')
 * )
 * ```
 */
export type Contract<
	TName extends string,
	TAbi extends Abi | readonly string[],
	TAddress extends undefined | Address = undefined,
	TBytecode extends undefined | Hex = undefined,
	TDeployedBytecode extends undefined | Hex = undefined,
	TCode extends undefined | Hex = undefined,
> = {
	/**
	 * The configured address of the contract. If not set, it will be undefined.
	 * Use the `withAddress` method to set or change the address.
	 */
	address: TAddress

	/**
	 * The JSON ABI. Human-readable input is parsed into JSON.
	 * @example
	 * ```typescript
	 * import { ERC20 } from '@tevm/contract'
	 *
	 * console.log(ERC20.abi.find((item) => item.type === 'function' && item.name === 'balanceOf'))
	 * // { name: 'balanceOf', inputs: [...], outputs: [...], ... }
	 * ```
	 */
	abi: JsonAbi<TAbi>

	/**
	 * Optional runtime bytecode override for read and write actions. It does not run the constructor.
	 */
	code: TCode

	/**
	 * The creation bytecode of the contract.
	 */
	bytecode: TBytecode

	/**
	 * The deployed bytecode of the contract.
	 */
	deployedBytecode: TDeployedBytecode

	/**
	 * The human-readable ABI. JSON input is formatted as Solidity signatures.
	 * @example
	 * ```typescript
	 * import { ERC20 } from '@tevm/contract'
	 *
	 * console.log(ERC20.humanReadableAbi)
	 * // ['constructor(string name, string symbol)', ...]
	 * ```
	 */
	humanReadableAbi: HumanReadableAbi<TAbi>

	/**
	 * The name of the contract. If imported, this will match the name of the contract import.
	 */
	name?: TName

	/**
	 * Action creators for events. Used to create event filters in a type-safe way.
	 * @example
	 * ```typescript
	 * import { ERC20 } from '@tevm/contract'
	 *
	 * const transferFilter = ERC20.events.Transfer({
	 *   args: { from: '0x0000000000000000000000000000000000000001' },
	 * })
	 * ```
	 */
	events: EventActionCreator<TAbi, TBytecode, TDeployedBytecode, TAddress>

	/**
	 * Action creators for contract view and pure functions.
	 * @example
	 * ```typescript
	 * import { ERC20 } from '@tevm/contract'
	 *
	 * const token = ERC20.withAddress('0x6B175474E89094C44Da98b954EedeAC495271d0F')
	 * const balanceAction = token.read.balanceOf(
	 *   '0x0000000000000000000000000000000000000001',
	 * )
	 * ```
	 */
	read: ReadActionCreator<HumanReadableAbi<TAbi>, TAddress, TCode>

	/**
	 * Action creators for contract payable and nonpayable functions.
	 * @example
	 * ```typescript
	 * import { ERC20 } from '@tevm/contract'
	 *
	 * const token = ERC20.withAddress('0x6B175474E89094C44Da98b954EedeAC495271d0F')
	 * const transferAction = token.write.transfer(
	 *   '0x0000000000000000000000000000000000000001',
	 *   1000n,
	 * )
	 * ```
	 */
	write: WriteActionCreator<HumanReadableAbi<TAbi>, TAddress, TCode>

	/**
	 * Builds the parameters needed to deploy the contract. Returns `{ abi, bytecode }`, plus
	 * `args` when the constructor takes arguments. Constructor argument types are inferred from
	 * the `constructor` entry in the ABI.
	 * When the ABI is only known as `Abi`, arguments are accepted without type checking.
	 *
	 * Requires the contract to have been created with `bytecode`.
	 *
	 * @throws {Error} `Bytecode is required to generate deploy data` if the contract has no
	 * `bytecode`. This is a runtime check with no type-level guard, so check `contract.bytecode`
	 * first when building contracts dynamically.
	 *
	 * @example
	 * ```typescript
	 * import { SimpleContract } from '@tevm/contract'
	 * import { createMemoryClient, PREFUNDED_ACCOUNTS } from 'tevm'
	 *
	 * const client = createMemoryClient()
	 * await client.tevmReady()
	 *
	 * const result = await client.tevmDeploy({
	 *   from: PREFUNDED_ACCOUNTS[0].address,
	 *   ...SimpleContract.deploy(42n),
	 *   addToMempool: true,
	 * })
	 * await client.tevmMine({ blockCount: 1 })
	 *
	 * if (!result.createdAddress) throw new Error('deployment failed')
	 * const counter = SimpleContract.withAddress(result.createdAddress)
	 * ```
	 */
	deploy: (
		...args: Abi extends JsonAbi<TAbi>
			? readonly unknown[]
			: EncodeDeployDataParameters<JsonAbi<TAbi>> extends { args: infer TArgs }
				? TArgs extends ReadonlyArray<any>
					? TArgs
					: []
				: []
	) => EncodeDeployDataParameters<JsonAbi<TAbi>>

	/**
	 * Adds an address to the contract. Read and write actions include `address` and `to`,
	 * and event filter actions include `address`. The method returns a new contract.
	 *
	 * The address is checksummed with `getAddress` before being stored, so `contract.address` is
	 * typed as Address because checksumming can change the input casing.
	 *
	 * @param {Address} address - The address the contract is deployed at
	 * @returns {Contract} A new contract instance bound to the address
	 * @throws {InvalidAddressError} If the address is not a valid Ethereum address.
	 *
	 * @example
	 * ```typescript
	 * import { ERC20 } from '@tevm/contract'
	 *
	 * const Dai = ERC20.withAddress('0x6b175474e89094c44da98b954eedeac495271d0f')
	 * console.log(Dai.address)   // '0x6B175474E89094C44Da98b954EedeAC495271d0F' — checksummed
	 * console.log(ERC20.address) // undefined — the original is untouched
	 * ```
	 */
	withAddress: <TNewAddress extends Address>(
		address: TNewAddress,
	) => Contract<TName, TAbi, Address, TBytecode, TDeployedBytecode, TCode>

	/**
	 * Attach a runtime override to the new contract's read and write actions.
	 * Use deploy(...) to initialize storage through the constructor. Passing encoded
	 * deployment input here would execute creation code as a function call.
	 * @param {Hex} encodedBytecode - Runtime bytecode to execute for the call
	 * @returns {Contract} A new contract instance with updated code
	 * @example
	 * ```typescript
	 * import { SimpleContract } from '@tevm/contract'
	 *
	 * const local = SimpleContract.withCode(SimpleContract.deployedBytecode)
	 * const action = local.read.get()
	 * console.log(action.code === SimpleContract.deployedBytecode) // true
	 * ```
	 */
	withCode: (encodedBytecode: Hex) => Contract<TName, TAbi, TAddress, TBytecode, TDeployedBytecode, Hex>
}
