---
"@tevm/contract": patch
---

`deploy` now accepts constructor arguments when the ABI is typed as the wide `Abi`. `CreateContractParams` can be used without type arguments, as its examples show. Bundlers can now drop unused prebuilt contracts.
