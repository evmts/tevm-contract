# Contract safety inventory

Review the complete module before replacing its SHA-256. Tiers describe the strongest
evidence for the named property. Formal results concern the dispatch model only.
ABI objects and nested arguments are borrowed and must remain immutable.
Event filters copy only the caller's own address, block bounds, strict flag and
arguments. Callers can select emitters but cannot replace the creator's metadata.
No native ownership transfers occur here. JS collection sizes scale with caller
input, so bound untrusted ABI sizes upstream.


src/Contract.ts [ARG] b88a6e0e5b5dc94e2c87cf840ab3ec6c930fc7e894377ffe6ed5ea39f6b5ca66 Type declarations or exports delegate runtime construction to audited factories.

src/CreateContractFn.ts [ARG] ea31ddc1434f079e71411299aa6263e4577decfb3ccdd5c44c1698db8e61b17f Type declarations or exports delegate runtime construction to audited factories.

src/CreateContractParams.ts [ARG] e515de1a62e79cd7608def6fd4f3b6fe7edb9579f4b7b4ed7b2b6bcc00f2a729 Type declarations or exports delegate runtime construction to audited factories.

src/FunctionActionCreator.ts [ARG] 2c6bc8dc58c8cac58a811f2c3d9da02b1d04cd9f6917a9fbace1b3d24cfabf99 Function types select matching source ABI entries and errors by name and mutability.

src/abi.ts [ARG] ac919108337ffcb0f4421af199dd09be0433a668c6687972ebc57b1d30178d34 Type helpers parse text once and retain original JSON declarations.

src/contract-lib/AdvancedContract.s.sol.ts [ARG] 80213c443b5302223d9b152500e5e99e209be57c5b7674405c4fc8c71f235160 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ERC20.ts [ARG] 8b025d2a0791327e3b3d4c1aa9adceba3beb03aedf04a26a96d752da1eaa6b7a Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ERC721.ts [ARG] b2eb8cbfce04f67ee12d780c6c3dbe65ef25d03b92d0387342ee169b55327524 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/ErrorContract.s.sol.ts [ARG] 1c63f55cdcf4ce23b235e99a74d3c3fbc1304732b3e774e70a04c3d66b3fd659 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/SimpleContract.s.sol.ts [ARG] d09ae9d1212d0d1c5a34f5f2e185db11db80e07476e4a7605b195068447933c6 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/contract-lib/index.ts [ARG] a8bd052f11799744b42df51026209f50f61a4c8ebbc4ff289804893e10cc21b9 Static contract data and module bindings use trusted literals and shared references. Consumers must avoid mutation. 

src/createContract.js [TEST] e820db85225cdc80414e02dd62787092aac47cd5bf68fdd4b04dead7015d2902 createContract.spec.ts covers parsing and binding. Builds allocate filtered lists and fresh closures. Address validation delegates to getAddress. Deployment requires bytecode. 

src/event/EventActionCreator.ts [ARG] ce4b14c203bf121a53c902398d70d025198be1946590de99c319b0d86592788f Type declarations or exports delegate runtime construction to audited factories.

src/event/eventFactory.js [FUZZ] 05c75e0fba7c7d2de77ba3476f84601f51b77adf962ff528f147f15a6b145e64 verify/oracle.ts checks event presence, ABI and bound or omitted addresses. selection.spec.ts checks per-call overrides and metadata isolation. Calls copy outer arrays.

src/functionActions.js [FUZZ] dcc97bb01567e459ae9c79cbc83b6ef09b39c70fa3f02abf40da60bf5c0de384 verify/oracle.ts checks Map insertion order, last metadata and fresh action arrays. Object.fromEntries creates own keys. Formatting delegates to formatAbi. 

src/index.ts [ARG] 3441ec96fc537b0f89dca70c4d001bd931689bbdaf47842cacd86d5dee37b6aa Type declarations or exports delegate runtime construction to audited factories. 

src/read/ReadActionCreator.ts [ARG] 5492845f673c8d4d0671350c8dd4cbdf7bf3be9fbd8a32e4a020be00800f73ba Type declarations or exports delegate runtime construction to audited factories.

src/read/readFactory.js [FV] 97475033dbd705b728c1bcbe6a4bf8ad5b46dafaca3b5a9dd1e1bda2b6db9c44 Dispatch.complete and exclusive partition pure/view from writes. Only the local allowlist is allocated.

src/write/WriteActionCreator.ts [ARG] f935694fc5d11e1ef751f6bc1f9066b60cdf2c6b0bb453412f5ebc144a51a02d Type declarations or exports delegate runtime construction to audited factories.

src/write/writeFactory.js [FV] d29636322d3a4ce75685cbeec19370f36f1b16262fb81935d24ef6f56437fded Dispatch.complete and exclusive partition payable/nonpayable from reads. Only the local allowlist is allocated.

