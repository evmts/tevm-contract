import type { Abi, FormatAbi, ParseAbi } from '@tevm/utils'

// A formatted signature omits compiler metadata. Only parse an ABI supplied as text.
export type JsonAbi<TAbi extends Abi | readonly string[]> = TAbi extends readonly string[]
	? ParseAbi<TAbi>
	: TAbi extends Abi
		? TAbi
		: never

export type HumanReadableAbi<TAbi extends Abi | readonly string[]> = TAbi extends readonly string[]
	? TAbi
	: FormatAbi<TAbi>
