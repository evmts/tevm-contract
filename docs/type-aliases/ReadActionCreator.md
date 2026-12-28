[**@tevm/contract**](../README.md)

***

[@tevm/contract](../README.md) / ReadActionCreator

# Type Alias: ReadActionCreator\<TSourceAbi, TAddress, TCode, TAddressArgs\>

> **ReadActionCreator**\<`TSourceAbi`, `TAddress`, `TCode`, `TAddressArgs`\> = `FunctionActionCreator`\<`JsonAbi`\<`TSourceAbi`\>, `"pure"` \| `"view"`, `TCode`, `TAddressArgs`\>

Defined in: [src/read/ReadActionCreator.ts:34](https://github.com/evmts/tevm-contract/blob/main/src/read/ReadActionCreator.ts#L34)

A mapping of view and pure contract methods to action creators.
This type provides a way to create type-safe read actions for contract methods.

## Type Parameters

| Type Parameter | Default type | Description |
| ------ | ------ | ------ |
| <a id="type-parameter-tsourceabi"></a> `TSourceAbi` *extends* `Abi` \| readonly `string`[] | - | The JSON or human-readable ABI of the contract. |
| <a id="type-parameter-taddress"></a> `TAddress` *extends* `Address` \| `undefined` | - | The address of the contract (optional). |
| <a id="type-parameter-tcode"></a> `TCode` *extends* `Hex` \| `undefined` | - | The runtime bytecode of the contract (optional). |
| <a id="type-parameter-taddressargs"></a> `TAddressArgs` | `TAddress` *extends* `undefined` ? `object` : `object` | Additional arguments for the address (derived from TAddress). |

## Example

```typescript
import { createContract } from '@tevm/contract'

const Token = createContract({
  humanReadableAbi: ['function balanceOf(address account) view returns (uint256)'],
  address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
})

const balanceAction = Token.read.balanceOf(
  '0x0000000000000000000000000000000000000001',
)
```
