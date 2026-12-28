[**@tevm/contract**](../README.md)

***

[@tevm/contract](../README.md) / WriteActionCreator

# Type Alias: WriteActionCreator\<TSourceAbi, TAddress, TCode, TAddressArgs\>

> **WriteActionCreator**\<`TSourceAbi`, `TAddress`, `TCode`, `TAddressArgs`\> = `FunctionActionCreator`\<`JsonAbi`\<`TSourceAbi`\>, `"payable"` \| `"nonpayable"`, `TCode`, `TAddressArgs`\>

Defined in: [src/write/WriteActionCreator.ts:35](https://github.com/evmts/tevm-contract/blob/main/src/write/WriteActionCreator.ts#L35)

A mapping of payable and nonpayable contract methods to action creators.
This type provides a way to create type-safe write actions for contract methods.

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
  humanReadableAbi: ['function transfer(address to, uint256 amount) returns (bool)'],
  address: '0x6B175474E89094C44Da98b954EedeAC495271d0F',
})

const transferAction = Token.write.transfer(
  '0x0000000000000000000000000000000000000001',
  1000n,
)
```
