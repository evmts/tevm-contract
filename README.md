# @tevm/contract

`@tevm/contract` is Tevm's shared, type-safe contract kernel. It defines the contract surface used by both the
[Tevm core node](https://github.com/evmts/tevm) and Tevm's bundler packages, so contract descriptions and
generated actions have one stable representation across the ecosystem.

This repository is the standalone home of the package formerly maintained at `packages/contract` in the Tevm
monorepo. Its Git history was preserved during the extraction.

## Install

Use Node.js `^24.24.0` or `^26.15.1`.

```sh
pnpm add @tevm/contract
```

The package does not require a Tevm node at runtime. Consumers that execute the actions produced here should install
the appropriate Tevm client separately. Action objects also work with viem’s ABI encoders.

The package temporarily consumes the published `@tevm/utils` compatibility package from Tevm core. That dependency
will be replaced by [Voltaire](https://github.com/evmts/voltaire); there is intentionally no standalone
`tevm-utils` repository.

## Usage

```ts
import { createContract } from '@tevm/contract'

const greeter = createContract({
	name: 'Greeter',
	humanReadableAbi: ['function greet() view returns (string)'] as const,
	address: '0x0000000000000000000000000000000000000001',
})

const action = greeter.read.greet()
console.log(action.functionName) // greet
```

This builds a description of the call. It sends no request and needs no deployed
contract. To execute it, use an address where the contract is deployed.

`createContract` accepts either a human-readable ABI or a JSON ABI. The returned value exposes typed read, write,
event, deployment, `withAddress`, and `withCode` action creators. JSON ABI types preserve compiler annotations such
as `internalType` on the contract, its actions and its deployment data.

`createContract` and `withAddress` throw on an invalid address and return a valid one in checksum form. You can call
`withAddress` and `withCode` in either order. The last `withCode` wins.

Event creators accept `address`, `args`, `fromBlock`, `toBlock` and `strict`. An address or list of addresses overrides
the contract binding for one filter. Without an override, an unbound filter omits `address`. The creator ignores
other options, so pass any client-specific settings to the query itself.

Keep the ABI literal with `as const` to check constructor arguments at compile time. If the ABI comes from an artifact
typed as `Abi`, `deploy` forwards the supplied arguments without checking their types.

For overloaded reads and writes, pass the action's `abi`, `functionName` and `args` to the encoder. Its
`humanReadableAbi` describes only the last matching declaration and may describe a different overload.

## Development

Use Node.js 26.15.1 and pnpm 12.30.1 from the repository root.

```sh
pnpm install --frozen-lockfile
pnpm lint
pnpm typecheck
pnpm build
pnpm check:package
pnpm test:coverage
pnpm test:e2e
pnpm bench
```

Use `pnpm test:unit` for unit tests and `pnpm test:fuzz` for all `*.fuzz.spec.ts` files. The contract suite runs
320 cases per property by default, and the selection suite runs 160. Each has a fixed seed. Set both suites to
the same seed and run count with `FUZZ_SEED=518833 FUZZ_RUNS=320 pnpm test:fuzz`.

The end-to-end suite requires a build and executes deployment, reads, writes, logs, and reverts in a local EVM using the
ESM and CommonJS entry points. Benchmarks report throughput and latency. CI runs the benchmark
suite to catch execution errors.

### TEVM integration

`pnpm test:tevm` runs built `@tevm/contract` actions through TEVM 2.0's memory client on the native and WASM ZEVM engines.
The suite bundles the source commit pinned in [the fixture manifest](test/tevm/package.json).
Start at the repository root. The fixture has a separate lockfile, so a fresh checkout needs
both installs. Fetch the pinned source into an empty directory.

```sh
pnpm install --frozen-lockfile
pnpm --dir test/tevm --ignore-workspace install --frozen-lockfile --ignore-scripts
commit=$(node -p "require('./test/tevm/package.json').tevm.commit")
mkdir -p tmp/tevm
curl -fsSL "https://codeload.github.com/evmts/tevm/tar.gz/$commit" | tar xz -C tmp/tevm --strip-components=1
```

Build the local package and bundle the downloaded source. The test suite runs
in memory and rejects network requests.

```sh
pnpm build
node test/tevm/bundle.mjs tmp/tevm
pnpm test:tevm
```

After editing this package, repeat `pnpm build` and `pnpm test:tevm`. If the
source pin changes, fetch and bundle that revision again. The [bundler](test/tevm/bundle.mjs)
and [integration suite](test/tevm.e2e.mjs) both check the TEVM version and source digest.
`--allow-drift` only relaxes the bundler check. The test still fails on a mismatched manifest.

The suite also records these behaviors.

- Overloaded events: this package filters by the last declaration, while TEVM's `packages/contract` copy resolves to the
  first. Pass the full `contract.abi` to `getContractEvents` to receive every overload.
- Mined writes that revert need an explicit `gas`. Without it, TEVM reports a generic internal error instead of a receipt.
- A wrong ABI type of the same width, such as `address` for `uint256`, decodes without an error. Compare values to catch it.

Add a changeset with `pnpm changeset`. Merging the generated version PR publishes to npm with
provenance once npm trusted publishing is configured for `evmts/tevm-contract` and `release.yml`.
See the [npm trusted publishing setup](https://docs.npmjs.com/trusted-publishers/).

## Documentation

The documentation site lives in [`site/`](./site) and is built with [vocs](https://vocs.dev) 2.x. GitHub Actions builds the
site, and the Vercel GitHub integration deploys main to [contract.tevm.sh](https://contract.tevm.sh). The umbrella Tevm
documentation remains at [tevm.sh](https://tevm.sh).

```sh
pnpm docs:dev      # local dev server
pnpm docs:build    # production build -> site/dist/public
pnpm docs:preview  # serve the production build
```

`pnpm run docs` is separate: it runs TypeDoc to regenerate the markdown API reference in [`docs/`](./docs) from source
JSDoc.

## License

[MIT](./LICENSE)

## Verification and safety

After a frozen install, run `bash scripts/verify.sh` on Linux with Node 26,
Python 3, Z3 and the Lean toolchain in `verify/lean`. The models cover routing
and selection among candidate selectors. They assume opaque hashes and do
not prove Keccak or the JavaScript engine. Review model correspondence
before changing any SHA-256 in the audit or pin manifest.

To replay the dispatch checks alone after installing dependencies, run these commands from the repository root.

```sh
(cd verify/lean && lake build)
FUZZ_SEED=518833 node verify/oracle.ts
```

The original 7,776 vectors use one function name per ABI. A second pass checks two fixed cases and 256 seeded
ABIs with up to 24 declarations. Each position has a distinct parameter width so repeated overloads can be
distinguished. Lean proves which positions belong to a group, how appending entries updates creator metadata,
and why each action keeps the methods in declaration order followed by all errors. The runner checks those
positions and the order of the exposed names against `createContract`. To reproduce a failure, use the printed
unsigned 32-bit seed and look for the reported case index and input.

| Gate | Observed result |
| --- | --- |
| Lean | Dispatch membership, exclusivity, append order, completeness and a mixed witness |
| Z3 | 2 satisfiable models with unsatisfiable counterexamples, 5 production pins |
| Local testing | 193 Vitest tests with 100% statement, branch, function and line coverage, 17 packaged EVM tests and 2 bundle tests |
| Differential fuzzing | 7,776 ordered ABI vectors spanning four mutabilities, events and errors, including duplicate and prototype-sensitive names |
| [Safety audit](SAFETY.md) | 20 reviewed modules, zero drift |
| Fresh construction + call | Median 3,130 ns, p95 8,320 ns, p99 14,950 ns, IQR 1,510 ns |
| Reused contract call | Median 100 ns, p95 240 ns, p99 2,091 ns, IQR 51 ns |

The Node 24.23.0 sample alternated fresh and reused contracts after warmup.
Each timed call was checked against the same expected action outside the timer.
Fresh construction includes ABI parsing in a running process. Timing varies by host.

## Tested behavior

Event filters follow the ABI’s indexed parameter order. For `Tagged(address indexed owner, string note, uint256 indexed id)`, passing `{ id: 2n, owner }` puts the owner topic first and the ID second. The [event filter tests](src/event/selection.spec.ts) check the encoded topics, including wildcard positions.

Run the linked tests from the repository root after installing dependencies.

```sh
./node_modules/.bin/vitest run --maxWorkers=1 src/abi-input.spec.ts src/binding.spec.ts src/createContract.spec.ts src/event/eventFactory.spec.ts src/event/selection.spec.ts src/read/readFactory.spec.ts src/routing.spec.ts src/write/writeFactory.spec.ts
```

If you change a linked test, update this page in the same change. [How Smithers checks the links](https://github.com/smithersai/action/blob/2c1ef951d3fdb397325333f7c3a26429e5a315af/docs/impact.md)
