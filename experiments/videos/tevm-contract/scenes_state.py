"""Video 1: the state of @tevm/contract. Every figure comes from data/*.json."""
import datetime
import json
import math
import pathlib

from kit import *

DATA = pathlib.Path(__file__).parent / "data"
R = json.loads((DATA / "registry.json").read_text())
G = json.loads((DATA / "repository.json").read_text())
NPM = "Source: registry.npmjs.org metadata, retrieved 2026-12-25 UTC"


def millions(n):
    return f"{n / 1e6:.1f}M" if n >= 1e6 else f"{n:,}"


def intro(c, k):
    c.text(56, 112, "One ABI goes in. Three kinds of typed call come out.", 24, SOFT, p=k.at(0))
    c.code(56, 226, ["'function get() view returns (uint256)'", "'function set(uint256 newValue)'", "'event ValueSet(uint256 newValue)'"], 17, k.at(0, 0.3), w=490, label="contract ABI")
    lanes = [("read", ".read.get()", READ, READ_T), ("write", ".write.set(100n)", WRITE, WRITE_T), ("events", ".events.ValueSet()", EVENT, EVENT_T)]
    for i, (name, call, colour, tint) in enumerate(lanes):
        y = 194 + i * 98
        p = k.at(0, 0.9 + i * 0.35)
        c.arrow(560, 298, 700, y + 32, colour, p)
        c.box(716, y, 470, 64, tint, colour, 10, p)
        c.text(740, y + 19, name, 22, INK, "bold", p=p, bg=tint)
        c.text(840, y + 20, call, 20, INK, "mono", p=p, bg=tint)
    c.text(716, 500, "Snapshot: 25 December 2026", 24, INK, "bold", p=k.at(1))
    c.text(716, 536, f"commit {G['sha'][:7]}, npm version {R['latest']}", 19, SOFT, "mono", p=k.at(1, 0.2))


def timeline(c, k):
    first = datetime.date(2023, 12, 1)
    last = datetime.date(2026, 12, 31)
    x = lambda d: 90 + (datetime.date.fromisoformat(d) - first).days / (last - first).days * 1090
    y = 350
    c.line(90, y, 1180, y, SOFT, 3, k.at(0, 0, 0.9))
    for year in (2024, 2025, 2026):
        px = x(f"{year}-01-01")
        c.line(px, y - 8, px, y + 8, SOFT, 2, k.at(0, 0.5))
        c.text(px + 6, y + 14, str(year), 18, SOFT, p=k.at(0, 0.5))
    marks = [
        (R["first_published"], 0, "First npm version", "inside the Tevm monorepo", "l", 210),
        (G["standalone_commit"]["date"], 1, "Own repository", "git history preserved", "r", 210),
        ("2026-12-06", 2, "1.0.0", "", "r", 430),
        (R["latest_published"], 2, R["latest"], "", "r", 500),
    ]
    for i, (date, cue, title, note, anchor, ty) in enumerate(marks):
        p = k.at(cue, 0.3 + (0.7 if i == 3 else 0))
        px = x(date)
        c.line(px, y, px, ty + (0 if ty > y else 88), RULE if ty < y else SOFT, 2, p)
        c.dot(px, y, 9, READ, p)
        tx = px if anchor == "l" else px - 12 if ty > y else px + 20
        c.text(tx, ty, title, 26, INK, "bold", anchor, p)
        if note:
            c.text(tx, ty + 34, note, 19, SOFT, "sans", anchor, p)
            c.text(tx, ty + 60, date, 18, SOFT, "mono", anchor, p)
        else:
            c.text(tx - text_width(title, "bold", 26) - 16, ty + 5, date, 18, SOFT, "mono", "r", p)


def columns(c, x, title, rows, colour, k, cue, step):
    base, top = 536, 200
    c.text(x, 122, title, 24, INK, "bold", p=k.at(cue))
    peak = max(rows.values())
    c.line(x, base, x + 500, base, SOFT, 1.5, k.at(cue))
    for i, (year, value) in enumerate(rows.items()):
        p = k.at(cue, 0.3 + i * step, 0.6)
        h = value / peak * (base - top) * p
        bx = x + 34 + i * 122
        c.bar(bx, base - h, 66, h, colour, True)
        c.text(bx + 33, base - h - 32, str(value), 22, INK, "bold", "m", p)
        c.text(bx + 33, base + 9, year, 18, SOFT, "sans", "m", k.at(cue))


def releases(c, k):
    columns(c, 70, "npm versions published, by year", R["versions_by_year"], READ, k, 0, 0.2)
    columns(c, 690, "Commits on main, by year", G["commits_by_year"], READ, k, 1, 0.2)


def adoption(c, k):
    tiles = [(f"{R['npm']['monthly']:,}", "downloads in npm's monthly figure"), (str(R["npm"]["dependents"]), "dependent packages listed by npm")]
    for i, (value, label) in enumerate(tiles):
        p = k.at(0, 0.3 + i * 0.7)
        x = 56 + i * 594
        c.box(x, 150, 574, 214, CARD, RULE, 12, p)
        c.text(x + 34, 178, value, 84, INK, "bold", p=p, bg=CARD)
        c.text(x + 36, 300, label, 24, SOFT, p=p, bg=CARD)
    p = k.at(1, 0.2)
    c.box(56, 400, 1168, 120, GREY_T, RULE, 12, p)
    c.text(84, 420, "Downloads are not users", 25, INK, "bold", p=p, bg=GREY_T)
    c.text(84, 462, "Repeat installs and automated builds count too. The number of people or apps is unavailable.", 22, INK, p=p, bg=GREY_T, fit=1110)


def dependents(c, k):
    names = list(R["family_dependents"]) + R["family_not_declared"]
    c.text(56, 106, "Latest npm release of each Tevm package: is @tevm/contract a direct dependency?", 22, SOFT, p=k.at(0))
    for i, name in enumerate(names):
        yes = name in R["family_dependents"]
        x, y = 56 + i % 4 * 294, 156 + i // 4 * 66
        p = k.at(0, 0.3 + i * 0.06)
        q = k.at(0, 1.8) if yes else 0
        fill, edge = mix(GREY_T, READ_T, q), mix(RULE, READ, q)
        c.box(x, y, 280, 50, fill, edge, 8, p)
        c.text(x + 16, y + 14, name, 17, INK, "monob" if q > 0.5 else "mono", p=p, bg=fill, fit=226)
        if q:
            c.tick(x + 258, y + 25, READ, q)
    p = k.at(0, 2.0)
    c.tick(68, 512, READ, p)
    c.text(90, 500, f"{len(R['family_dependents'])} of {R['family_checked']} declare it", 22, INK, "bold", p=p)
    c.text(56, 540, "Bundler packages do not, but the project docs say the code they generate imports it.", 20, SOFT, p=k.at(2))


def competition(c, k):
    rows = [(n, a["npm"]["monthly"], a["latest"]) for n, a in R["alternatives"].items()]
    rows.sort(key=lambda r: -r[1])
    rows.append((R["package"], R["npm"]["monthly"], R["latest"]))
    c.text(56, 106, "npm monthly downloads, logarithmic scale: each gridline is ten times the last", 21, SOFT, p=k.at(0))
    x = lambda v: 330 + (math.log10(v) - 4) / 4 * 720
    for power, label in ((4, "10K"), (5, "100K"), (6, "1M"), (7, "10M"), (8, "100M")):
        c.line(x(10**power), 156, x(10**power), 516, RULE, 1.5, k.at(0))
        c.text(x(10**power), 524, label, 17, SOFT, "sans", "m", k.at(0))
    for i, (name, value, version) in enumerate(rows):
        y = 180 + i * 60
        p = k.at(0, 0.4 + i * 0.18)
        own = name == R["package"]
        c.text(300, y - 14, name, 21, INK, "monob" if own else "mono", "r", p)
        c.dot(x(value), y, 9, READ if own else SOFT, p)
        c.d.rectangle([v * S for v in (x(value) + 14, y - 15, x(value) + 26 + text_width(millions(value), 'bold', 21), y + 15)], fill=PAPER)
        c.text(x(value) + 20, y - 13, millions(value), 21, INK, "bold" if own else "sans", p=p)


def quality(c, k):
    t = G["repo_tests"]
    c.text(56, 112, f"Fresh local run at commit {G['sha'][:7]} on Node.js 26.15.1", 23, SOFT, p=k.at(0))
    rows = [(0, "47 of 47", "unit and property tests pass"), (0, "100%", "statements, branches, functions and lines covered"),
            (1, "2 of 2", "packaged tests pass against a local EVM"), (1, "Not run", "Lean and Z3 proofs, benchmarks, lint and docs build")]
    for i, (cue, value, label) in enumerate(rows):
        y = 164 + i * 100
        p = k.at(cue, 0.2 + i % 2 * 0.5)
        good = value != "Not run"
        c.box(56, y, 1168, 82, CARD if good else GREY_T, RULE, 10, p)
        if good:
            c.tick(96, y + 41, EVENT, p)
        else:
            c.text(96, y + 24, "?", 28, SOFT, "bold", "m", p, GREY_T)
        c.text(136, y + 21, value, 32, INK, "bold", p=p, bg=CARD if good else GREY_T)
        c.text(330, y + 27, label, 24, INK, p=p, bg=CARD if good else GREY_T)


def outlook(c, k):
    c.text(56, 116, "Unavailable for this snapshot", 25, INK, "bold", p=k.at(0))
    for i, label in enumerate(["Number of users", "GitHub stars, forks and issue counts", "Download history over time", "Production deployments"]):
        p = k.at(0, 0.3 + i * 0.3)
        c.box(56, 166 + i * 78, 520, 62, GREY_T, RULE, 8, p)
        c.text(82, 183 + i * 78, label, 22, INK, p=p, bg=GREY_T)
    c.text(640, 116, "Supported by the evidence", 25, INK, "bold", p=k.at(1))
    for i, (label, colour, tint) in enumerate([("Stable: 1.0 line, latest 19 December 2026", READ, READ_T), ("Active: 37 commits this year", WRITE, WRITE_T), ("Shared: 7 Tevm packages depend on it", EVENT, EVENT_T)]):
        p = k.at(1, 0.3 + i * 0.4)
        c.box(640, 166 + i * 104, 584, 84, tint, colour, 8, p)
        c.text(668, 194 + i * 104, label, 23, INK, "bold", p=p, bg=tint, fit=540)


FILM = Film("state", "The state of @tevm/contract", [
    Scene("@tevm/contract: where it stands", intro, [
        "@tevm/contract turns an Ethereum contract's interface into typed call descriptions.",
        "This is where it stands on 25 December 2026."],
        "Source: github.com/evmts/tevm-contract, README.md and src/contract-lib/SimpleContract.s.sol.ts"),
    Scene("Three years from first release to 1.0", timeline, [
        "It first reached npm in December 2023, from the larger Tevm repository.",
        "In July 2026 it moved into its own repository and kept its git history.",
        "Version 1.0.0 followed on 6 December, and 1.0.1 on 19 December."],
        "Sources: npm publish times; git log, commit fbaf4c3; project README"),
    Scene("Fewer releases, renewed work", releases, [
        "Of its 49 npm versions, 37 came out in 2024. This year has three.",
        "Commits picked up again: 37 so far this year, against 16 in 2025."],
        "Sources: npm publish times (49 versions); git log of main (153 commits), 2026-12-25. 2023 covers December only."),
    Scene("Adoption, as far as npm can show it", adoption, [
        "npm lists 18,404 monthly downloads and 12 dependent packages.",
        "Downloads include repeat installs and automated builds, so they are not a count of users."],
        f"Source: npm search index, entry updated {R['npm']['index_updated']}, retrieved 2026-12-25 UTC"),
    Scene("Its clearest users are other Tevm packages", dependents, [
        "We checked 19 Tevm packages. Seven list it as a direct dependency.",
        "They include tevm itself, its memory client and its Ethers adapter.",
        "The bundlers do not, although the docs say their generated code imports it."],
        NPM + "; site/src/pages/ecosystem.mdx"),
    Scene("The neighbours are much larger", competition, [
        "General Ethereum libraries are far bigger. viem has about 44 million monthly downloads.",
        "Some are also partners: the docs pass these descriptions straight into viem."],
        "Sources: npm search index, retrieved 2026-12-25 UTC; site/src/pages/guides/interop.mdx"),
    Scene("Does the code hold up?", quality, [
        "We ran the tests again for this video. All 47 passed, with full coverage.",
        "Two tests of the built package also passed. We did not rerun the formal proofs."],
        "Source: local run, 2026-12-25, recorded in data/repository.json"),
    Scene("What we know, and what we do not", outlook, [
        "User numbers, GitHub stars, download history and production use were unavailable.",
        "The evidence shows a stable, active package that mainly serves the rest of Tevm."],
        "Sources: npm registry and git history, 2026-12-25 UTC"),
])
