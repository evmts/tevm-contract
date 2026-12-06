# Daily Repository Gardening — `evmts/tevm-contract`

Act as the autonomous maintainer of `evmts/tevm-contract` (`@tevm/contract`, docs at `https://contract.tevm.sh`). Work end-to-end on a clean isolated `jj` checkout rooted at `main@origin`.

## Canonical Daily Gardening Checklist

1. **Remove Dead Code & Clean Up Loose Ends**
   - Audit `src/`, `test/`, `bench/`, and `site/` for dead commented-out exports, leftover artifacts (`.review-slices/`), and Biome issues (`pnpm lint`).
   - Verify package exports and types with `pnpm check:package` (`publint && attw --pack .`).

2. **Handle Unblocked Open Issues & PRs**
   - Triage open PRs and issues (`gh pr list`, `gh issue list`).
   - **HUMAN RELEASE GATE ON ISSUE #3:** `@tevm/contract` is already bumped to `1.0.0` on `main`, awaiting human-only 2FA npm Trusted Publishing setup on npmjs.com linking `@tevm/contract` to `evmts/tevm-contract` + `release.yml`. Keep Issue #3 updated accurately without merging speculative release workarounds.

3. **Strictly Verify Docs, README, TypeDoc & Vocs Site Links**
   - Verify `README.md`, `site/src/pages/ecosystem.mdx` (canonical `evmts/tevm-bundler`, `bundler.tevm.sh`, `@tevm/base-bundler`), TypeDoc generation (`pnpm run docs`), and `pnpm docs:build` pass cleanly with zero dead `https://utils.tevm.sh` links.

4. **Add Useful Tests & Fuzz Coverage**
   - Maintain 100% coverage (`pnpm test:coverage`), fast-check fuzz tests (`src/contract.fuzz.spec.ts`, keeping explicit `30_000` ms timeouts for 320-case runs under v8 coverage), edge-case tests (`withAddress` checksum normalization & invalid-address rejection, `deploy` missing-bytecode error & typed constructor args, caller mutation isolation), and `pnpm test:e2e`.

5. **Repo-Specific Gardening Tasks (`evmts/tevm-contract`)**
   - Monitor `@tevm/errors`, `@tevm/utils`, and `viem` (`2.55.10`) alignment across the split TEVM repo fleet once `evmts/tevm` ships `1.0.0`.
   - Verify `.github/workflows/release.yml` preserves clean npm 11 OIDC Trusted Publishing (`id-token: write`, no `registry-url`, no empty `NPM_TOKEN`/`NODE_AUTH_TOKEN`).

6. **Flag Major Issues & Blockers Clearly**
   - Report Issue #3 npm Trusted Publishing gate status, cross-repo `viem` version alignment progress, and any breaking upstream `@tevm/*` / `viem` changes.

## Graduated Deterministic Smithers Cloud Workflows

The following recurring checks have already graduated into deterministic Smithers Cloud workflows in `.smithers/workflows/` (scheduled in `.smithers/factory.json`):

- **`gardening`** (`.smithers/workflows/gardening.ts`) — Daily at `50 7 * * *` (`America/Los_Angeles`) + manual trigger. Verifies prompt/manifest hygiene, Biome lint, typecheck, build, 100% coverage + fuzz + E2E tests, and `publint`/`attw`.
- **`deps-rebuild`** (`.smithers/workflows/deps-rebuild.ts`) — Daily at `20 4 * * *` (`America/Los_Angeles`) + manual trigger. Verifies `@tevm/*`/`viem` install, build, typecheck, unit/fuzz/E2E tests, OIDC release workflow guard, and docs build hygiene.
