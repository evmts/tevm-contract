# @tevm/contract

`@tevm/contract` is Tevm's shared, type-safe contract kernel. It defines the contract surface used by both the
[Tevm core node](https://github.com/evmts/tevm) and Tevm's bundler packages, so contract descriptions and
generated actions have one stable representation across the ecosystem.

This repository is the standalone home of the package formerly maintained at `packages/contract` in the Tevm
monorepo. Its Git history was preserved during the extraction.

## Install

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
	humanReadableAbi: ['function greet() view returns (string)'],
	address: '0x0000000000000000000000000000000000000001',
})

const action = greeter.read.greet()
```

`createContract` accepts either a human-readable ABI or a JSON ABI. The returned value exposes typed read, write,
event, deployment, `withAddress`, and `withCode` action creators.

## Development

This repository uses Node.js 26 and pnpm 12.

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

Use `pnpm test:unit` for unit tests and `pnpm test:fuzz` for the property tests alone. The fuzz suite defaults to
320 cases per property and a fixed seed. Reproduce a run with `FUZZ_SEED=518833 FUZZ_RUNS=320 pnpm test:fuzz`.

The end-to-end suite requires a build and executes deployment, reads, writes, logs, and reverts in a local EVM using the
ESM and CommonJS entry points. Benchmarks report throughput and latency. CI runs the benchmark
suite to catch execution errors.

### TEVM integration

`pnpm test:tevm` runs built `@tevm/contract` actions through TEVM 2.0's memory client on the native and WASM ZEVM engines.
TEVM 2.0 is not on npm, so the suite bundles the source commit pinned in `test/tevm/package.json`. Setup needs network
access once. The bundle and test steps run offline.

```sh
commit=$(node -p "require('./test/tevm/package.json').tevm.commit")
mkdir -p tmp/tevm
curl -fsSL "https://codeload.github.com/evmts/tevm/tar.gz/$commit" | tar xz -C tmp/tevm --strip-components=1
pnpm --dir test/tevm --ignore-workspace install --frozen-lockfile --ignore-scripts
pnpm build
node test/tevm/bundle.mjs tmp/tevm
pnpm test:tevm
```

`bundle.mjs` fails if the bundled TEVM source differs from the pinned digest. To try another TEVM revision, pass
`--allow-drift`, review the test results, then update the pin. The suite also records these behaviors:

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

| Gate | Cloudflare observation |
| --- | --- |
| Lean | Dispatch membership, exclusivity, append order, completeness and a mixed witness |
| Z3 | 2 satisfiable models with unsatisfiable counterexamples, 5 production pins |
| Testing | 47 Vitest tests, 100% statements, branches, functions and lines, 2 packaged EVM tests |
| Differential fuzzing | 7,776 ordered ABI vectors spanning four mutabilities, events and errors, including duplicate and prototype-sensitive names |
| [Safety audit](SAFETY.md) | 18 reviewed modules, zero drift |
| Fresh construction + call | Median 3,130 ns, p95 8,320 ns, p99 14,950 ns, IQR 1,510 ns |
| Reused contract call | Median 100 ns, p95 240 ns, p99 2,091 ns, IQR 51 ns |

The Node 24.23.0 sample alternated fresh and reused contracts after warmup.
Each timed call was checked against the same expected action outside the timer.
Fresh construction includes ABI parsing in a running process. Timing varies by host.
