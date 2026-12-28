type Parameter = { readonly type: string; readonly components?: readonly Parameter[] }
type Item = { readonly name: string; readonly inputs: readonly Parameter[] }

type CanonicalType<TParameter extends Parameter> = TParameter extends {
	type: `tuple${infer TSuffix}`
	components: infer TComponents extends readonly Parameter[]
}
	? `(${CanonicalTypes<TComponents>})${TSuffix}`
	: TParameter['type'] extends `uint${infer TSuffix extends '' | `[${string}`}`
		? `uint256${TSuffix}`
		: TParameter['type'] extends `int${infer TSuffix extends '' | `[${string}`}`
			? `int256${TSuffix}`
			: TParameter['type']

type CanonicalTypes<TParameters extends readonly Parameter[]> = TParameters extends readonly [
	infer THead extends Parameter,
	...infer TTail extends readonly Parameter[],
]
	? TTail extends readonly []
		? CanonicalType<THead>
		: `${CanonicalType<THead>},${CanonicalTypes<TTail>}`
	: ''

/**
 * The canonical signature of a function or event, as used to compute its selector.
 * @template TItem - The ABI function or event.
 */
export type CanonicalSignature<TItem extends Item> = TItem extends Item
	? `${TItem['name']}(${CanonicalTypes<TItem['inputs']>})`
	: never

type SignaturesByName<TItem extends Item> = {
	[TOverload in TItem as TOverload['name']]: CanonicalSignature<TOverload>
}

/**
 * Keeps the items whose name is shared by at least one item with a different signature.
 * @template TItem - A union of ABI functions or events.
 * @template TSignatures - The signatures declared for each name.
 */
export type OverloadedItem<TItem extends Item, TSignatures = SignaturesByName<TItem>> = TItem extends Item
	? [TSignatures[TItem['name'] & keyof TSignatures]] extends [CanonicalSignature<TItem>]
		? never
		: TItem
	: never
