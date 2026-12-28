import type {
	Abi,
	AbiFunction,
	AbiParametersToPrimitiveTypes,
	ExtractAbiFunction,
	ExtractAbiFunctionNames,
	FormatAbi,
	Hex,
} from '@tevm/utils'
import type { CanonicalSignature, OverloadedItem } from './CanonicalSignature.js'

type FunctionArgs<TMethod extends AbiFunction> = AbiParametersToPrimitiveTypes<TMethod['inputs']> & any[]

type Creator<TMethod extends AbiFunction, TError, TFields> = (<
	TArgs extends FunctionArgs<TMethod> = FunctionArgs<TMethod>,
>(
	...args: TArgs
) => {
	functionName: TMethod['name']
	humanReadableAbi: FormatAbi<[TMethod]>
	abi: readonly [TMethod, ...(TMethod | TError)[]]
} & (TArgs['length'] extends 0 ? {} : { args: TArgs }) &
	TFields) & {
	functionName: TMethod['name']
	humanReadableAbi: FormatAbi<[TMethod]>
	abi: readonly [TMethod]
} & TFields

/** Read and write creators select overloads by mutability and append all custom errors on invocation. Overloads also get a key per canonical signature. */
export type FunctionActionCreator<
	TAbi extends Abi,
	TMutability extends AbiFunction['stateMutability'],
	TCode extends Hex | undefined,
	TAddressArgs,
> = {
	[TName in ExtractAbiFunctionNames<TAbi, TMutability>]: Creator<
		ExtractAbiFunction<TAbi, TName, TMutability>,
		Extract<TAbi[number], { type: 'error' }>,
		(TCode extends undefined ? {} : { code: TCode }) & TAddressArgs
	>
} & {
	[TOverload in OverloadedItem<
		ExtractAbiFunction<TAbi, ExtractAbiFunctionNames<TAbi, TMutability>, TMutability>
	> as CanonicalSignature<TOverload>]: Creator<
		TOverload,
		Extract<TAbi[number], { type: 'error' }>,
		(TCode extends undefined ? {} : { code: TCode }) & TAddressArgs
	>
}
