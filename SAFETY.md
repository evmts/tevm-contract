# Contract safety inventory

Review the complete module before replacing its SHA-256. Tiers describe the strongest
evidence for the named property. Formal results concern the dispatch model only.
ABI objects and nested arguments are borrowed and must remain immutable. Treat
event options as trusted because the final spread can override metadata.
No native ownership transfers occur here. JS collection sizes scale with caller
input, so bound untrusted ABI sizes upstream.


src/Contract.ts [ARG] f5c9cd34aba2bec6b1ccebeead772a9807372ccc3feed5fee213dceeddde1d69 Type declarations or exports delegate runtime construction to audited factories. 

src/CreateContractFn.ts [ARG] c17675c56744873756acc8faca603cf87a05d0e2220dcd3ce5363905a00df8b5 Type declarations or exports delegate runtime construction to audited factories. 

src/CreateContractParams.ts [ARG] def9d23d8616e9e25f7785504aa3f9a241913e9177c403e0deb1800f8da41ed8 Type declarations or exports delegate runtime construction to audited factories. 

src/contract-lib/AdvancedContract.s.sol.ts [ARG] c11ed2741eba087d3dcd4cd6d5c24f38703e1f2a69ab9b735aed08c9093fe3de Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ERC20.ts [ARG] 3d02c9eb7e0a8337ffffc3f0f37774ae367ddb26ec41ebebac114881149bd01f Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ERC721.ts [ARG] ffe9f583eff1a8031e242eb439bb128f38f7974b57d94fe1059282430920f9eb Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ErrorContract.s.sol.ts [ARG] 24515649ffdec752787d721682daf35de1ab5a6163973be0af3b25f9b651472e Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/SimpleContract.s.sol.ts [ARG] 73e9be0b87a6c2d74fa51910028d24c11fe052c049cdc819568300016b055ad2 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/index.ts [ARG] a8bd052f11799744b42df51026209f50f61a4c8ebbc4ff289804893e10cc21b9 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/createContract.js [TEST] e820db85225cdc80414e02dd62787092aac47cd5bf68fdd4b04dead7015d2902 createContract.spec.ts covers parsing and binding. Builds allocate filtered lists and fresh closures. Address validation delegates to getAddress. Deployment requires bytecode. 

src/event/EventActionCreator.ts [ARG] b98eb5a37d6f1b21af28cfc2af1600b5c3c9873eff75a1901266c10bcc654ccd Type declarations or exports delegate runtime construction to audited factories. 

src/event/eventFactory.js [FUZZ] 9aa28c8afb357b0b15de907b77ebe115b8df728c705b2a97166a95b6c37f4992 verify/oracle.ts checks event presence, ABI and bound or omitted addresses. Creator metadata mutations precede publication. Calls copy outer arrays. 

src/functionActions.js [FUZZ] dcc97bb01567e459ae9c79cbc83b6ef09b39c70fa3f02abf40da60bf5c0de384 verify/oracle.ts checks Map insertion order, last metadata and fresh action arrays. Object.fromEntries creates own keys. Formatting delegates to formatAbi. 

src/index.ts [ARG] 3441ec96fc537b0f89dca70c4d001bd931689bbdaf47842cacd86d5dee37b6aa Type declarations or exports delegate runtime construction to audited factories. 

src/read/ReadActionCreator.ts [ARG] 4faeff1d66f48042bdc33aa1b8f2b6e212ce4cb6f23e89dd43cae8a6103d749e Type declarations or exports delegate runtime construction to audited factories. 

src/read/readFactory.js [FV] ebe4aaa4e81fc3e6fc14e30dcc2127e153e6585a4ce8b3d8a250641f0cf8395f Dispatch.complete and exclusive partition pure/view from writes. Only the local allowlist is allocated. 

src/write/WriteActionCreator.ts [ARG] 4811529723b0a4d1d70edd0edcbe7e886d36cdb09ff0790f3d0a734afb50eb8f Type declarations or exports delegate runtime construction to audited factories. 

src/write/writeFactory.js [FV] ceeb0e3b732f743033c9de072e7902b3b9fe83e94df5315d2908b717bc32314d Dispatch.complete and exclusive partition payable/nonpayable from reads. Only the local allowlist is allocated. 

