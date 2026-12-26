---
"@tevm/contract": patch
---

Unbound event creators and filters now omit `address`. Spreading an unbound filter into a query preserves the caller's address or address list. Bound filters still supply their contract address.
