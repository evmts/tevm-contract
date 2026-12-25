/**
 * @typedef {{ readonly type: string, readonly components?: readonly Parameter[] }} Parameter
 */

/**
 * Expands a parameter to the type used in selectors. Tuples become their component list, and the
 * `uint` and `int` aliases become `uint256` and `int256`.
 * @param {Parameter} parameter
 * @returns {string}
 */
const canonicalType = ({ type, components = [] }) =>
	type.startsWith('tuple')
		? `(${components.map(canonicalType).join(',')})${type.slice('tuple'.length)}`
		: type.replace(/^u?int(?=\[|$)/, '$&256')

/**
 * Adds one creator per overload, keyed by canonical signature such as `quote(uint256)`. Names with a
 * single signature are left alone. The keys are not enumerable, so listing or spreading the creators
 * still yields one entry per name.
 *
 * @template {Record<string, unknown>} TCreators
 * @template {{ readonly name: string, readonly inputs: readonly Parameter[] }} TItem
 * @param {TCreators} creators - Creators keyed by name. Mutated and returned.
 * @param {readonly TItem[]} items - The ABI items behind the creators.
 * @param {(item: TItem) => unknown} create - Builds the creator for a single ABI item.
 * @returns {TCreators}
 */
export const addOverloads = (creators, items, create) => {
	/** @type {Map<string, TItem[]>} */
	const names = new Map()
	for (const item of items) {
		const overloads = names.get(item.name)
		if (overloads) overloads.push(item)
		else names.set(item.name, [item])
	}
	for (const [name, overloads] of names) {
		if (overloads.length === 1) continue
		const signatures = new Map(overloads.map((item) => [`${name}(${item.inputs.map(canonicalType).join(',')})`, item]))
		if (signatures.size === 1) continue
		for (const [signature, item] of signatures) {
			Object.defineProperty(creators, signature, { value: create(item), configurable: true, writable: true })
		}
	}
	return creators
}
