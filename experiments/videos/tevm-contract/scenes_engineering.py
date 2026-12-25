"""Video 3: one overloaded call traced through the source. Numbers come from data/engineering.json."""
import json
import pathlib

from kit import *

DATA = pathlib.Path(__file__).parent / "data"
E = json.loads((DATA / "engineering.json").read_text())
X = json.loads((DATA / "excerpts.json").read_text())["excerpts"]
RUN = "Values: examples/engineering.mjs, @tevm/contract 1.0.1, Node.js 26.15.1"
STAGES = ["createContract", "writeFactory", "functionActions", "creator", "viem"]


def excerpt(c, name, x, y, size, p, w, hot=(), tint=READ_T):
    e = X[name]
    lines = [l.replace("\t", "  ") for l in e["lines"]]
    indent = min(len(l) - len(l.lstrip()) for l in lines if l.strip())
    return c.code(x, y, [l[indent:] for l in lines], size, p, w, e["start"], f"{e['file']} @ a162a20", hot=hot, tint=tint)


def rail(c, active):
    """Where we are in the request."""
    x = 56
    for i, name in enumerate(STAGES):
        w = text_width(name, "mono", 16) + 28
        on = i == active
        c.chip(x, 102, name, WRITE if on else RULE, WRITE_T if on else CARD, 1, 16, w, "monob" if on else "mono", 32)
        x += w
        if i < len(STAGES) - 1:
            c.arrow(x + 6, 118, x + 38, 118, SOFT)
            x += 44


def question(c, k):
    sig = ["function safeTransferFrom(address from, address to, uint256 tokenId)",
           "function safeTransferFrom(address from, address to, uint256 tokenId, bytes data)"]
    c.code(56, 124, sig, 20, k.at(0), w=1168, label="two declarations in the ERC721 ABI")
    c.code(56, 300, ["nft.write.safeTransferFrom(from, to, 7n)"], 25, k.at(1), w=1168, label="our request", hot=(0,), tint=WRITE_T)
    c.text(640, 462, "Which declaration runs, and who decides?", 34, INK, "bold", "m", k.at(1, 0.8))


def route(c, k):
    rows = [("createContract", "parses the ABI and sorts it", READ, READ_T), ("writeFactory", "keeps functions that change state", WRITE, WRITE_T),
            ("functionActions", "groups overloads by name", WRITE, WRITE_T), ("creator", "packs your arguments with the ABI", WRITE, WRITE_T),
            ("viem encodeFunctionData", "picks an overload, encodes the call", EVENT, EVENT_T)]
    for i, (name, what, colour, tint) in enumerate(rows):
        y = 112 + i * 92
        p = k.at(0, 0.2 + i * 0.45)
        c.box(150, y, 800, 66, tint, colour, 10, p)
        c.text(178, y + 20, name, 21, INK, "monob", p=p, bg=tint)
        c.text(922, y + 20, what, 21, INK, "sans", "r", p, tint)
        if i:
            c.arrow(550, y - 24, 550, y - 3, SOFT, p)
    p = k.at(1, 0.2)
    c.line(980, 112, 980, 454, SOFT, 3, p)
    c.text(1000, 250, "this package:", 21, INK, "bold", p=p)
    c.text(1000, 280, "builds data only", 21, INK, p=p)
    c.line(980, 480, 980, 546, EVENT, 3, p)
    c.text(1000, 500, "separate library", 21, INK, p=p)


def partition(c, k):
    rail(c, 0)
    excerpt(c, "partition", 56, 156, 18, k.at(0), 1168)
    L = E["lanes"]
    groups = [("functions", L["functions"], INK), ("events", L["event"], EVENT), ("errors", L["error"], "#6b7280"), ("constructor", L["constructor"], "#c9c5ba")]
    order = [g for g, (_, n, _) in enumerate(groups) for _ in range(n)]
    order = sorted(range(len(order)), key=lambda i: (i * 7) % len(order)), order
    sort = k.at(1, 0.2, 1.2)
    shuffled, kinds = order
    seen = [0] * 4
    c.text(56, 322, f"{E['abiItems']} ABI items", 22, INK, "bold", p=k.at(0, 0.5))
    for i, kind in enumerate(kinds):
        x0, y0 = 56 + shuffled.index(i) * 46.6, 380
        x1, y1 = 260 + seen[kind] * 46.6, 364 + kind * 52
        seen[kind] += 1
        p = k.at(0, 0.6)
        x, y = x0 + (x1 - x0) * sort, y0 + (y1 - y0) * sort
        if p > 0:
            c.bar(x, y, 38 * p, 38 * p, groups[kind][2])
    for g, (name, n, _) in enumerate(groups):
        c.text(236, 368 + g * 52, name, 22, INK, "sans", "r", k.at(1, 1.0))
        c.text(276 + n * 46.6, 368 + g * 52, str(n), 22, INK, "bold", p=k.at(1, 1.2))


def lanes(c, k):
    rail(c, 1)
    excerpt(c, "read", 56, 156, 18, k.at(0), 1168)
    excerpt(c, "write", 56, 254, 18, k.at(0, 0.5), 1168)
    c.text(56, 366, f"{E['lanes']['functions']} functions split by stateMutability", 22, INK, "bold", p=k.at(1))
    for i, (name, n, note, colour) in enumerate([("read", E["lanes"]["view"], "view", READ), ("write", E["lanes"]["nonpayable"], "nonpayable", WRITE)]):
        y = 418 + i * 72
        p = k.at(1, 0.3 + i * 0.4, 0.8)
        c.text(56, y + 9, name, 23, INK, "monob", p=p)
        c.bar(170, y, n * 90 * p, 44, colour)
        c.text(170 + n * 90 * p + 16, y + 9, f"{n} {note}", 22, INK, p=p)


def group(c, k):
    rail(c, 2)
    excerpt(c, "group", 56, 156, 17, k.at(0), 740, hot=(1, 2, 3), tint=WRITE_T)
    c.text(836, 160, "Map entry", 21, SOFT, p=k.at(1))
    c.box(836, 196, 388, 58, WRITE_T, WRITE, 10, k.at(1, 0.1))
    c.text(1030, 211, "safeTransferFrom", 23, INK, "monob", "m", k.at(1, 0.1), WRITE_T)
    for i, label in enumerate(["3 inputs", "4 inputs"]):
        p = k.at(1, 0.6 + i * 0.6)
        x = 836 + i * 202
        c.arrow(x + 93, 262, x + 93, 300, SOFT, p)
        c.box(x, 308, 186, 64, CARD, WRITE, 8, p)
        c.text(x + 93, 326, label, 22, INK, "sans", "m", p, CARD)
    p = k.at(1, 1.8)
    c.text(836, 408, f"{E['lanes']['nonpayable']} declarations", 24, INK, p=p)
    c.text(836, 444, f"{E['writeNames']} names under .write", 24, INK, "bold", p=p)


def creator(c, k):
    rail(c, 3)
    excerpt(c, "creator", 56, 156, 16.5, k.at(0), 660, hot=(0, 4), tint=WRITE_T)
    p = k.at(1, 0.1)
    c.text(752, 160, "action.abi holds 10 items", 24, INK, "bold", p=p)
    for i in range(E["actionAbi"]):
        over = i < E["actionOverloads"]
        q = k.at(1, 0.3 + i * 0.1)
        x, y = 752 + i % 5 * 94, 208 + i // 5 * 62
        fill, edge = (WRITE_T, WRITE) if over else (GREY_T, "#6b7280")
        c.box(x, y, 84, 50, fill, edge, 8, q)
        c.text(x + 42, y + 14, "call" if over else "error", 18, INK, "sans", "m", q, fill)
    q = k.at(2, 0.1)
    c.box(752, 362, 472, 164, CARD, RULE, 10, q)
    c.text(776, 380, "Why both overloads travel", 21, INK, "bold", p=q, bg=CARD)
    c.text(776, 418, "The package never counts arguments.", 21, INK, p=q, bg=CARD)
    c.text(776, 450, "It passes on both choices, and the", 21, INK, p=q, bg=CARD)
    c.text(776, 482, "encoder decides.", 21, INK, p=q, bg=CARD)


def choose(c, k):
    rail(c, 4)
    c.box(56, 270, 260, 130, WRITE_T, WRITE, 12, k.at(0))
    c.text(186, 296, "one action.abi", 22, INK, "bold", "m", k.at(0), WRITE_T)
    c.text(186, 338, "both overloads", 21, INK, "sans", "m", k.at(0), WRITE_T)
    rows = [("(from, to, 7n)", "3 arguments", E["selector3"], E["calldataBytes3"]), ("(from, to, 7n, '0xbeef')", "4 arguments", E["selector4"], E["calldataBytes4"])]
    for i, (args, note, selector, size) in enumerate(rows):
        y = 168 + i * 200
        p = k.at(i, 0.5)
        c.arrow(326, 320 + i * 30, 412, y + 70, SOFT, p)
        c.box(430, y, 360, 140, CARD, RULE, 12, p)
        c.text(456, y + 26, note, 24, INK, "bold", p=p, bg=CARD)
        c.text(456, y + 78, args, 20, INK, "mono", p=p, bg=CARD, fit=326)
        q = k.at(i, 1.1)
        c.arrow(800, y + 70, 856, y + 70, EVENT, q)
        c.box(874, y, 350, 140, EVENT_T, EVENT, 12, q)
        c.text(900, y + 20, selector, 34, INK, "monob", p=q, bg=EVENT_T)
        c.text(900, y + 84, f"selector, then {size - 4} bytes", 21, INK, p=q, bg=EVENT_T)


def timing(c, k):
    B = E["bench"]
    c.text(56, 104, "Median time per operation, microseconds (n = 5,000 each)", 23, SOFT, p=k.at(0))
    rows = [("Build contract from ABI text", "construct", READ), ("Attach an address", "bind", READ), ("Encode with viem", "encode", READ), ("Create one action", "action", READ)]
    peak = B["construct"]["median"]
    c.line(400, 156, 400, 482, SOFT, 1.5, k.at(0))
    for i, (label, key, colour) in enumerate(rows):
        y = 172 + i * 78
        p = k.at(0, 0.3 + i * 0.3, 0.8)
        c.text(380, y + 8, label, 22, INK, "sans", "r", p)
        w = B[key]["median"] / peak * 660 * p
        c.bar(400, y, w, 44, colour)
        c.text(400 + w + 14, y + 8, f"{B[key]['median'] / 1000:.2f}", 23, INK, "bold", p=p)
    p = k.at(1, 0.1)
    c.box(56, 502, 1168, 62, GREY_T, RULE, 10, p)
    c.text(84, 520, "One local run on a shared, busy machine. Read the order of magnitude, not the decimals.", 22, INK, p=p, bg=GREY_T, fit=1112)


def answer(c, k):
    rows = [("The package", "splits read from write, groups overloads, and hands over plain data", WRITE, WRITE_T), ("The encoder", "matches the arguments to one overload and produces the bytes", EVENT, EVENT_T)]
    for i, (who, what, colour, tint) in enumerate(rows):
        y = 124 + i * 120
        p = k.at(0, 0.2 + i * 0.7)
        c.box(56, y, 1168, 98, tint, colour, 12, p)
        c.text(88, y + 33, who, 27, INK, "bold", p=p, bg=tint)
        c.text(290, y + 36, what, 24, INK, p=p, bg=tint)
    p = k.at(1, 0.1)
    c.text(56, 388, "In practice", 25, INK, "bold", p=p)
    c.text(56, 432, "Create the contract object once and reuse it.", 25, INK, p=p)
    c.text(56, 474, "Pass the whole action to the encoder, so it can see every overload and error.", 25, INK, p=k.at(1, 0.5))


FILM = Film("engineering", "How one call finds its overload", [
    Scene("One name, two functions", question, [
        "ERC721 tokens have two functions named safeTransferFrom. One takes extra data.",
        "We will follow a three-argument call to see how the right one is chosen."],
        "Source: src/contract-lib/ERC721.ts at a162a20"),
    Scene("The route of the request", route, [
        "It passes through four parts of @tevm/contract, then viem's encoder.",
        "The package only builds data. It runs no contract itself."],
        "Source: src/createContract.js, src/write/writeFactory.js, src/functionActions.js at a162a20"),
    Scene("createContract sorts the ABI", partition, [
        "createContract parses the ABI, then sorts its items with three filters.",
        "ERC721 gives 13 functions, 3 events and 8 errors. The constructor is left out."], RUN),
    Scene("Two factories, one difference", lanes, [
        "The read and write factories share one helper. Only the allowed list differs.",
        "Eight view functions go to read. Five that can change state go to write."], RUN),
    Scene("functionActions groups the overloads", group, [
        "The helper keeps one Map entry for each function name.",
        "Both versions share an entry, so five declarations become four names."], RUN),
    Scene("The creator builds the action", creator, [
        "Our call reaches the creator, which returns a fresh object every time.",
        "Its ABI holds both overloads and all eight errors, so failures can be decoded.",
        "The package does not choose an overload. It leaves that to the encoder."], RUN),
    Scene("viem picks the overload", choose, [
        "viem matches the arguments. Three of them give selector 0x42842e0e.",
        "Add the data argument, and the selector becomes 0xb88d4fde."], RUN),
    Scene("Where the time goes", timing, [
        "Building the contract object is slow by comparison. Creating an action is quick.",
        "The timings are rough, but the gap is large: about 59 microseconds against 0.23."], RUN + ", --bench"),
    Scene("So who decides?", answer, [
        "The package organises the choices, and the encoder picks from your arguments.",
        "So build a contract once, reuse it, and pass its actions on whole."],
        "Source: github.com/evmts/tevm-contract at a162a20; viem 2.58.14"),
])
