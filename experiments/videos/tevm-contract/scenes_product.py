"""Video 2: tutorial. Code comes from examples/product.mjs, results from data/product.json."""
import json
import pathlib

from kit import *

HERE = pathlib.Path(__file__).parent
P = json.loads((HERE / "data" / "product.json").read_text())
EXAMPLE = (HERE / "examples" / "product.mjs").read_text().splitlines()
SOURCE = "Code: examples/product.mjs. Output: recorded run, Node.js 26.15.1, @tevm/contract 1.0.1"


def take(start, count=1):
    """Exact lines from the example, found by how the first one starts."""
    i = next(i for i, line in enumerate(EXAMPLE) if line.strip().startswith(start))
    block = EXAMPLE[i : i + count]
    indent = min(len(l) - len(l.lstrip("\t")) for l in block if l.strip())
    return [l[indent:].replace("\t", "  ") for l in block]


def short(value, head=10, tail=4):
    return value if len(value) <= head + tail + 3 else f"{value[:head]}...{value[-tail:]}"


ADDRESS = short(P["address"], 8, 6)


def slot(c, x, y, value, colour, tint, p, label="stored value"):
    c.box(x, y, 210, 150, tint, colour, 14, p, width=2.5)
    c.text(x + 105, y + 16, label, 18, SOFT, "sans", "m", p, tint)
    c.text(x + 105, y + 48, value, 66, INK, "bold", "m", p, tint)


def goal(c, k):
    p = k.at(0, 0.2)
    slot(c, 250, 210, "42", READ, READ_T, p)
    c.arrow(490, 285, 790, 285, WRITE, k.at(0, 1.2, 0.8), 4)
    c.text(640, 240, "set(100n)", 24, INK, "mono", "m", k.at(0, 1.4))
    slot(c, 820, 210, "100", EVENT, EVENT_T, k.at(0, 2.0))
    for i, label in enumerate(["one Node.js process", "no wallet", "no keys", "no network calls"]):
        c.chip(166 + i * 240, 450, label, RULE, CARD, k.at(1, 0.2 + i * 0.25), 20, 226, "sans", 46)


def install(c, k):
    p = k.at(0)
    c.code(56, 118, ["npm install @tevm/contract@1.0.1 viem@2.58.14 \\", "  @ethereumjs/evm@10.2.0 @ethereumjs/util@10.2.0"], 21, p, w=1168, label="terminal")
    roles = [("@tevm/contract", "describes the call", READ, READ_T), ("viem", "encodes and decodes it", WRITE, WRITE_T), ("@ethereumjs/evm", "runs it", EVENT, EVENT_T)]
    for i, (name, role, colour, tint) in enumerate(roles):
        x = 56 + i * 404
        q = k.at(0, 1.0 + i * 0.5)
        c.box(x, 300, 360, 120, tint, colour, 12, q)
        c.text(x + 180, 322, name, 23, INK, "monob", "m", q, tint)
        c.text(x + 180, 366, role, 22, INK, "sans", "m", q, tint)
        if i:
            c.arrow(x - 40, 360, x - 6, 360, SOFT, q)
    q = k.at(1, 0.1)
    c.box(56, 470, 1168, 74, GREY_T, RULE, 10, q)
    c.text(84, 493, "Node.js", 22, INK, "bold", p=q, bg=GREY_T)
    c.text(190, 494, "^24.24.0 || ^26.15.1", 21, INK, "mono", p=q, bg=GREY_T)


def deploy(c, k):
    c.code(56, 112, take("const deployment =") + take("const created ="), 16, k.at(0), w=1168, label="1. deploy")
    p = k.at(0, 0.8)
    c.text(56, 256, "What deploy(42n) returns", 22, INK, "bold", p=p)
    for i, (key, value) in enumerate([("args", "[42n]"), ("bytecode", "0x..."), ("abi", "[...]")]):
        q = k.at(0, 1.0 + i * 0.3)
        c.box(56, 296 + i * 66, 420, 54, READ_T, READ, 8, q)
        c.text(80, 311 + i * 66, key, 20, INK, "monob", p=q, bg=READ_T)
        c.text(452, 311 + i * 66, value, 20, INK, "mono", "r", q, READ_T)
    c.arrow(500, 385, 640, 385, SOFT, k.at(1, 0.2))
    c.text(570, 348, "run", 20, SOFT, "sans", "m", k.at(1, 0.2))
    q = k.at(1, 0.6)
    c.box(664, 296, 560, 186, EVENT_T, EVENT, 12, q)
    c.text(692, 316, "New contract address", 22, INK, "bold", p=q, bg=EVENT_T)
    c.text(692, 362, P["address"], 20, INK, "mono", p=q, bg=EVENT_T, fit=520)
    c.text(692, 420, "stored value: 42", 22, INK, p=q, bg=EVENT_T)


def bind(c, k):
    c.code(56, 118, take("const counter =", 2), 20, k.at(0), w=1168, label="2. bind the address")
    p = k.at(0, 0.8)
    c.box(56, 290, 500, 200, CARD, RULE, 12, p)
    c.text(84, 312, "SimpleContract", 24, INK, "monob", p=p, bg=CARD)
    c.text(84, 368, "address: undefined", 21, SOFT, "mono", p=p, bg=CARD)
    c.text(84, 424, "the original, unchanged", 21, SOFT, p=p, bg=CARD)
    c.arrow(576, 390, 704, 390, READ, k.at(0, 1.4))
    q = k.at(0, 1.8)
    c.box(724, 290, 500, 200, READ_T, READ, 12, q)
    c.text(752, 312, "counter", 24, INK, "monob", p=q, bg=READ_T)
    c.text(752, 368, f"address: {ADDRESS}", 21, INK, "mono", p=q, bg=READ_T)
    c.text(752, 424, "a new object, ready to call", 21, INK, p=q, bg=READ_T)


def read(c, k):
    c.code(56, 112, take("const action = counter.read.get()"), 20, k.at(0), w=560, label="3. describe the read")
    fields = [("functionName", P["readFunction"]), ("address", ADDRESS), ("to", ADDRESS), ("abi", "[...]"), ("humanReadableAbi", "[...]")]
    p = k.at(0, 0.7)
    c.box(56, 232, 560, 300, READ_T, READ, 12, p)
    c.text(80, 250, "A plain object. Nothing has run yet.", 21, INK, "bold", p=p, bg=READ_T)
    for i, (key, value) in enumerate(fields):
        q = k.at(0, 0.9 + i * 0.15)
        c.text(80, 296 + i * 44, key, 19, INK, "monob", p=q, bg=READ_T)
        c.text(592, 296 + i * 44, value, 19, INK, "mono", "r", q, READ_T)
    steps = [("viem encodes it", P["readCalldata"], WRITE, WRITE_T), ("the EVM returns, viem decodes", P["before"], EVENT, EVENT_T)]
    for i, (label, value, colour, tint) in enumerate(steps):
        q = k.at(1, 0.2 + i * 0.9)
        y = 232 + i * 160
        c.arrow(636, y + 70, 700, y + 70, SOFT, q) if i == 0 else c.arrow(966, y - 18, 966, y - 2, SOFT, q)
        c.box(720, y, 504, 140, tint, colour, 12, q)
        c.text(748, y + 20, label, 22, INK, p=q, bg=tint)
        c.text(748, y + 62, value, 40, INK, "monob", p=q, bg=tint)


def write(c, k):
    c.code(56, 112, take("const written ="), 20, k.at(0), w=1168, label="4. write")
    data = P["writeCalldata"]
    p = k.at(0, 0.7)
    c.box(56, 232, 1168, 130, WRITE_T, WRITE, 12, p)
    c.text(84, 250, "Encoded call", 22, INK, "bold", p=p, bg=WRITE_T)
    c.text(84, 294, data[:10], 26, INK, "monob", p=p, bg=WRITE_T)
    c.text(84, 328, "set(uint256)", 17, SOFT, "mono", p=p, bg=WRITE_T)
    c.text(290, 294, "0...064", 26, INK, "monob", p=p, bg=WRITE_T)
    c.text(290, 328, "100 in hexadecimal, padded to 32 bytes", 17, SOFT, "sans", p=p, bg=WRITE_T)
    c.arrow(640, 372, 640, 404, SOFT, k.at(1, 0.1))
    q = k.at(1, 0.4)
    c.box(56, 414, 1168, 130, EVENT_T, EVENT, 12, q)
    c.text(84, 432, "Decoded event log", 22, INK, "bold", p=q, bg=EVENT_T)
    c.text(84, 482, f"{P['event']}  {{ newValue: {P['eventValue']} }}", 28, INK, "monob", p=q, bg=EVENT_T)
    c.text(1196, 486, f"{P['logCount']} log emitted", 21, INK, "sans", "r", q, EVENT_T)


def confirm(c, k):
    c.code(56, 112, take("assert.equal(out.before", 3), 20, k.at(0), w=640, label="5. check")
    for i, (label, value) in enumerate([("Read before", P["before"]), ("Event value", P["eventValue"]), ("Read after", P["after"])]):
        p = k.at(0, 0.6 + i * 0.6)
        y = 296 + i * 84
        c.box(56, y, 640, 68, EVENT_T, EVENT, 10, p)
        c.tick(92, y + 34, EVENT, p)
        c.text(124, y + 20, label, 23, INK, p=p, bg=EVENT_T)
        c.text(668, y + 18, value, 26, INK, "monob", "r", p, EVENT_T)
    q = k.at(1, 0.2)
    c.box(740, 112, 484, 420, CARD, RULE, 12, q)
    c.text(768, 134, "How to tell it worked", 24, INK, "bold", p=q, bg=CARD)
    for i, line in enumerate(["The script exits without an error.", "It prints \"before\": \"42n\"", "and \"after\": \"100n\".", "", "If any check fails, Node stops", "with an AssertionError instead."]):
        c.text(768, 190 + i * 42, line, 22, INK, p=q, bg=CARD, fit=430)


def mistakes(c, k):
    rows = [(0, "counter.read.set", P["setOnRead"], "The set function changes state, so it exists only under .write.", WRITE, WRITE_T),
            (1, "SimpleContract.withAddress('0x1234')", P["badAddress"], "A bad address is rejected when you attach it, before any call.", WRITE, WRITE_T)]
    for i, (cue, code, result, why, colour, tint) in enumerate(rows):
        y = 124 + i * 224
        p = k.at(cue, 0.1)
        c.code(56, y, [code], 21, p, w=640)
        c.arrow(712, y + 28, 760, y + 28, SOFT, k.at(cue, 0.6))
        q = k.at(cue, 0.8)
        c.box(780, y, 444, 57, tint, colour, 10, q)
        c.text(1002, y + 15, result, 22, INK, "monob", "m", q, tint)
        c.text(56, y + 84, why, 23, INK, p=q)


def recap(c, k):
    for i, (name, note, colour, tint) in enumerate([("Describe", "with @tevm/contract", READ, READ_T), ("Run", "with your EVM client", WRITE, WRITE_T), ("Decode", "with the same ABI", EVENT, EVENT_T)]):
        x = 56 + i * 404
        p = k.at(0, 0.2 + i * 0.5)
        c.box(x, 140, 360, 150, tint, colour, 14, p)
        c.text(x + 180, 168, name, 34, INK, "bold", "m", p, tint)
        c.text(x + 180, 226, note, 22, INK, "sans", "m", p, tint)
        if i:
            c.arrow(x - 40, 215, x - 6, 215, SOFT, p)
    c.code(56, 350, ["cd examples", "npm install", "node product.mjs"], 23, k.at(1, 0.1), w=1168, label="run it yourself, from this video's source folder")


FILM = Film("product", "Tutorial: from 42 to 100", [
    Scene("Tutorial: change 42 to 100, and prove it", goal, [
        "We will deploy a contract that stores 42, change it to 100, and prove it changed.",
        "Once installed, it all runs locally in one Node.js process."], SOURCE),
    Scene("Install", install, [
        "@tevm/contract describes each call, viem encodes it, and EthereumJS runs it.",
        "You need a recent Node.js 24 or 26 release."],
        "Source: package.json at a162a20 (engines); examples/package.json"),
    Scene("Step 1: deploy the counter", deploy, [
        "SimpleContract ships with the package. Its deploy method only returns data.",
        "The local EVM runs it and gives us the new contract's address."], SOURCE),
    Scene("Step 2: attach the address", bind, [
        "Attach the address. You get a new object, and the original stays as it was."], SOURCE),
    Scene("Step 3: read the value", read, [
        "read.get builds a plain object that says what to call, and where.",
        "viem encodes it, the EVM runs it, and the answer is 42."], SOURCE),
    Scene("Step 4: write a new value", write, [
        "To write, use write.set. The encoded call carries the number 100.",
        "The contract emits one ValueSet event, which decodes to 100."], SOURCE),
    Scene("Step 5: check the result", confirm, [
        "Read again and compare: 42 before, 100 in the event, 100 now.",
        "If the script prints both values, it worked. A failed check stops it with an error."], SOURCE),
    Scene("Two mistakes that show up early", mistakes, [
        "There is no set under read, because set changes state.",
        "A malformed address fails as soon as you attach it."], SOURCE),
    Scene("Describe, run, decode", recap, [
        "That is the pattern: describe the call, run it, then decode the result.",
        "The complete script is in the examples folder beside this video's source."], SOURCE),
])
