# Contract safety inventory

Review the complete module before replacing its SHA-256. Tiers describe the strongest
evidence for the named property. Formal results concern the dispatch model only.
ABI objects and nested arguments are borrowed and must remain immutable. Treat
event options as trusted because the final spread can override metadata.
No native ownership transfers occur here. JS collection sizes scale with caller
input, so bound untrusted ABI sizes upstream.


src/Contract.ts [ARG] d8c443a8312f86710dfd6a9d05186d588055455d0641e2f3d85d84a0866b2856 Type declarations or exports delegate runtime construction to audited factories. 

src/CreateContractFn.ts [ARG] 0d4e1ab5e880855d488e26a389b82ff9bcfa0379fb8fc848b27863b6c6b0a7cb Type declarations or exports delegate runtime construction to audited factories. 

src/CreateContractParams.ts [ARG] 8fa393485e882fdd38d2d4105d6f99162975bf5f7b8ddbcc087f2d916221a2aa Type declarations or exports delegate runtime construction to audited factories. 

src/contract-lib/AdvancedContract.s.sol.ts [ARG] 80213c443b5302223d9b152500e5e99e209be57c5b7674405c4fc8c71f235160 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ERC20.ts [ARG] 8b025d2a0791327e3b3d4c1aa9adceba3beb03aedf04a26a96d752da1eaa6b7a Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ERC721.ts [ARG] b2eb8cbfce04f67ee12d780c6c3dbe65ef25d03b92d0387342ee169b55327524 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ErrorContract.s.sol.ts [ARG] 1c63f55cdcf4ce23b235e99a74d3c3fbc1304732b3e774e70a04c3d66b3fd659 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/SimpleContract.s.sol.ts [ARG] d09ae9d1212d0d1c5a34f5f2e185db11db80e07476e4a7605b195068447933c6 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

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

