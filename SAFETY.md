# Contract safety inventory

Review the complete module before replacing its SHA-256. Tiers describe the strongest
evidence for the named property. Formal results concern the dispatch model only.
ABI objects and nested arguments are borrowed and must remain immutable. Treat
event options as trusted because the final spread can override metadata.
No native ownership transfers occur here. JS collection sizes scale with caller
input, so bound untrusted ABI sizes upstream.


src/Contract.ts [ARG] 884fda547f3da03d2512c8202df38b7912b1e1a624d2470f9a1d2a549501e0e0 Type declarations or exports delegate runtime construction to audited factories. 

src/CreateContractFn.ts [ARG] 86679b978d76d22ca21ceb91ebf58564661b2e13e135e348d71c030f7599829d Type declarations or exports delegate runtime construction to audited factories. 

src/CreateContractParams.ts [ARG] def9d23d8616e9e25f7785504aa3f9a241913e9177c403e0deb1800f8da41ed8 Type declarations or exports delegate runtime construction to audited factories. 

src/OverloadCreators.ts [ARG] 73c658f182bf4496335b0d495102af4da4d264d3e0974772bee536005dc18f80 Type declarations or exports delegate runtime construction to audited factories. 

src/contract-lib/AdvancedContract.s.sol.ts [ARG] c11ed2741eba087d3dcd4cd6d5c24f38703e1f2a69ab9b735aed08c9093fe3de Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ERC20.ts [ARG] 3d02c9eb7e0a8337ffffc3f0f37774ae367ddb26ec41ebebac114881149bd01f Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ERC721.ts [ARG] ffe9f583eff1a8031e242eb439bb128f38f7974b57d94fe1059282430920f9eb Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ErrorContract.s.sol.ts [ARG] 24515649ffdec752787d721682daf35de1ab5a6163973be0af3b25f9b651472e Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/SimpleContract.s.sol.ts [ARG] 73e9be0b87a6c2d74fa51910028d24c11fe052c049cdc819568300016b055ad2 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/index.ts [ARG] a8bd052f11799744b42df51026209f50f61a4c8ebbc4ff289804893e10cc21b9 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/createContract.js [TEST] e820db85225cdc80414e02dd62787092aac47cd5bf68fdd4b04dead7015d2902 createContract.spec.ts covers parsing and binding. Builds allocate filtered lists and fresh closures. Address validation delegates to getAddress. Deployment requires bytecode. 

src/event/EventActionCreator.ts [ARG] a516fbd02faa5340e57430d6e0bc78fc557afc9cdd99e8dc7ddbac5f5f0cf1b0 Type declarations or exports delegate runtime construction to audited factories. 

src/event/eventFactory.js [FUZZ] 33a602167ba9a68482c63c7b2b72ac7f9849d645626642fd61f5bfdfbb89d6d9 verify/oracle.ts checks event presence and ABI. Creator metadata mutations precede publication. Calls copy outer arrays. 

src/functionActions.js [FUZZ] 29c065d3fcbb08f71c139d5c53fee9d608b42d62c29afe3e84b17c7f0d37d771 verify/oracle.ts checks Map insertion order, last metadata and fresh action arrays. Object.fromEntries creates own keys. Formatting delegates to formatAbi. 

src/index.ts [ARG] 3441ec96fc537b0f89dca70c4d001bd931689bbdaf47842cacd86d5dee37b6aa Type declarations or exports delegate runtime construction to audited factories. 

src/overloads.js [FUZZ] 702bfaea9aa2a0dc3c4399568c331589102bd9651feb9acb6bc88fc968e194fb contract.fuzz.spec.ts checks each signature key against hashed selectors and topics. Solidity names have no parentheses, so a signature never replaces a name. Keys are own and not enumerable. 

src/read/ReadActionCreator.ts [ARG] a67f06d4e18b311487ee8b616f8bf9aa900ece0b7c9c380853c33def2f3f04c9 Type declarations or exports delegate runtime construction to audited factories. 

src/read/readFactory.js [FV] ebe4aaa4e81fc3e6fc14e30dcc2127e153e6585a4ce8b3d8a250641f0cf8395f Dispatch.complete and exclusive partition pure/view from writes. Only the local allowlist is allocated. 

src/write/WriteActionCreator.ts [ARG] 58c47380c84b9e44e99f394fcf9dbdb72bb9b82ca1f32c278bad92f45cd328d5 Type declarations or exports delegate runtime construction to audited factories. 

src/write/writeFactory.js [FV] ceeb0e3b732f743033c9de072e7902b3b9fe83e94df5315d2908b717bc32314d Dispatch.complete and exclusive partition payable/nonpayable from reads. Only the local allowlist is allocated. 

