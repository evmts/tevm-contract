# @tevm/contract in three short videos

Three silent, captioned videos about [evmts/tevm-contract](https://github.com/evmts/tevm-contract)
at commit `a162a208bb9df7f233738031dc665ad056b7bdd6`, as of 2026-12-25 UTC.

| Video | Question it answers | Length |
| --- | --- | --- |
| state | Who uses the package, how is it changing, and what is unknown? | 83 s |
| product | How do I deploy, read, write and check a contract with it? | 72 s |
| engineering | How does one `safeTransferFrom` call find the right overload? | 86 s |

Output is 1280x720 H.264 at 24 fps with no audio track. Captions are drawn into
the picture, and `captions/*.vtt` has the same text and times for a later voiceover.

## Render

Needs Python 3.10 or later, `pip install -r requirements.txt`, and ffmpeg with
libx264. The first render used Python 3.13, Pillow 13.0.0 and ffmpeg 6.1.1. Fonts
are Liberation Sans and JetBrains Mono under `/usr/share/fonts/truetype`; change
`FONT_ROOT` in `kit.py` if yours are elsewhere.

```sh
python3 render.py --out out                  # all three, one encoder thread
python3 render.py --out out product          # one video
python3 render.py --out out --stills         # one PNG per caption
python3 render.py --captions                 # rewrite captions/*.vtt after an edit
python3 check.py --out out --repo CHECKOUT   # all checks
```

`CHECKOUT` is a full-history clone of the repository at the commit above. Leave out
`--repo` or `--out` to skip those checks.

## Rerun the examples

Use Node.js `^24.24.0 || ^26.15.1`, as the package requires.

```sh
cd examples
npm install
node product.mjs                 # recorded in data/product.json
node engineering.mjs --bench     # recorded in data/engineering.json
```

Both scripts stop with an error if a result is wrong. Timings will differ on your
machine; the recorded ones come from one run on a busy shared computer.

`python3 collect.py` replaces `data/registry.json` with today's npm figures. After
that, update the captions in `scenes_state.py` until `check.py` passes.

## Files

- `scenes_*.py`: pictures and captions for each video
- `kit.py`: drawing, timing and the overflow guard; `render.py`, `check.py`: entry points
- `data/`: the figures and source excerpts shown on screen

## Sources

All retrieved 2026-12-25 UTC.

- Package metadata and publish dates: <https://registry.npmjs.org/@tevm%2fcontract>,
  and the same address for each package named in `collect.py`
- Monthly downloads and dependents: npm search index, for example
  <https://registry.npmjs.org/-/v1/search?text=@tevm/contract>. The entry for this
  package was last updated 2026-12-19.
- History: `git log` of `main` (153 commits). The standalone repository starts at `fbaf4c3`.
- Source files at the commit above: `src/createContract.js`, `src/functionActions.js`,
  `src/read/readFactory.js`, `src/write/writeFactory.js`, `src/contract-lib/ERC721.ts`,
  `src/contract-lib/SimpleContract.s.sol.ts`, `package.json`, `README.md`
- Project docs at the commit above: `site/src/pages/ecosystem.mdx`, `site/src/pages/guides/interop.mdx`,
  `site/src/pages/guides/bundler.mdx`
- Test results: local run of the repository's Vitest and end-to-end suites on Node.js 26.15.1,
  recorded in `data/repository.json`

## Limits

- Not available: user counts, GitHub stars, forks and issues, download history, production deployments.
- npm downloads count installs, not people. npm does not say which 12 packages it counts as dependents.
- The 19 Tevm packages are a hand-picked list. Others may exist.
- Not rerun: the project's Lean and Z3 proofs, its benchmarks, lint and docs build.

Excerpts from the project are under its MIT licence. Diagrams and text are original.
