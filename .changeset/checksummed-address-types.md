---
"@tevm/contract": major
---

`createContract` and `withAddress` now type a bound address and its action fields as `Address`. The original string literal could differ from the checksummed value returned at runtime. If you require the exact input spelling, keep the input separately. Use `Address` for the normalized output. Runtime behavior is unchanged.
