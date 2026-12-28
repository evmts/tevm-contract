import { formatAbi } from '@tevm/utils'
import { addOverloads } from '../overloads.js'

/**
 * Creates the event action creators from the given parameters.
 * This factory function generates a set of typed event creators for a contract,
 * allowing for easy and type-safe creation of event filters.
 * An overloaded name resolves to its last declaration. Its canonical signatures reach every overload.
 *
 * @param {object} params - The parameters for creating event action creators.
 * @param {ReadonlyArray<import('@tevm/utils').AbiEvent>} params.events - The ABI of the contract events.
 * @param {import('@tevm/utils').Hex | undefined} [params.bytecode] - The bytecode of the contract (optional).
 * @param {import('@tevm/utils').Hex | undefined} [params.deployedBytecode] - The deployed bytecode of the contract (optional).
 * @param {import('@tevm/utils').Address | undefined} [params.address] - The address of the deployed contract (optional).
 *
 * @example
 * ```javascript
 * import { eventsFactory } from './eventFactory.js'
 *
 * const abi = [
 *   {
 *     type: 'event',
 *     name: 'Transfer',
 *     inputs: [
 *       { type: 'address', name: 'from', indexed: true },
 *       { type: 'address', name: 'to', indexed: true },
 *       { type: 'uint256', name: 'value', indexed: false }
 *     ]
 *   }
 * ]
 *
 * const events = eventsFactory({ events: abi })
 *
 * // Create a filter for the Transfer event
 * const transferFilter = events.Transfer({
 *   fromBlock: 'latest',
 *   toBlock: 'latest',
 *   args: {
 *     from: '0x0000000000000000000000000000000000000001',
 *     to: '0x0000000000000000000000000000000000000002'
 *   }
 * })
 * ```
 */
export const eventsFactory = ({ events, bytecode, deployedBytecode, address }) => {
	/** @param {import('@tevm/utils').AbiEvent} eventAbi */
	const createFilter = (eventAbi) => {
		const { name: eventName } = eventAbi
		/** @type {[import('@tevm/utils').AbiEvent]} */
		const abi = [eventAbi]
		const humanReadableAbi = formatAbi(abi)
		/**
		 * Creates an event filter for a specific event.
		 * @param {object} [params] - The parameters for creating the event filter.
		 * @param {import('@tevm/utils').Address | readonly import('@tevm/utils').Address[]} [params.address] - Override the emitter for this call.
		 * @param {import('@tevm/utils').BlockNumber | import('@tevm/utils').BlockTag} [params.fromBlock] - The starting block for the filter.
		 * @param {import('@tevm/utils').BlockNumber | import('@tevm/utils').BlockTag} [params.toBlock] - The ending block for the filter.
		 * @param {object} [params.args] - The indexed arguments to filter by.
		 * @param {boolean} [params.strict] - Whether to use strict matching for arguments.
		 */
		const creator = (params = {}) => {
			const emitter = Object.hasOwn(params, 'address') ? (params.address ?? address) : address
			return {
				eventName,
				abi: abi.slice(),
				humanReadableAbi: [...humanReadableAbi],
				bytecode,
				deployedBytecode,
				...(emitter === undefined ? {} : { address: emitter }),
				...(Object.hasOwn(params, 'fromBlock') ? { fromBlock: params.fromBlock } : {}),
				...(Object.hasOwn(params, 'toBlock') ? { toBlock: params.toBlock } : {}),
				...(Object.hasOwn(params, 'strict') ? { strict: params.strict } : {}),
				...(Object.hasOwn(params, 'args') ? { args: params.args } : {}),
			}
		}
		creator.abi = abi.slice()
		creator.eventName = eventName
		creator.humanReadableAbi = [...humanReadableAbi]
		creator.bytecode = bytecode
		creator.deployedBytecode = deployedBytecode
		if (address !== undefined) creator.address = address
		return creator
	}

	return addOverloads(
		Object.fromEntries(events.map((eventAbi) => [eventAbi.name, createFilter(eventAbi)])),
		events,
		createFilter,
	)
}
