---
"@tevm/contract": patch
---

Contract, deployment and action types now preserve JSON ABI fields such as `internalType`. Event filters accept a per-call emitter address or address list and ignore unrelated options that could overwrite event metadata. Pass client-specific options to the query itself.
