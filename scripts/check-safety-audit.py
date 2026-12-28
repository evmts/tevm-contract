"""Require a reviewed digest for each production module and its rationale."""
import hashlib
from pathlib import Path

root = Path(__file__).resolve().parents[1]
lines = (root / "SAFETY.md").read_text().splitlines()
entries = {}
for number, line in enumerate(lines, 1):
    line = line.strip()
    if line.startswith("src/"):
        fields = line.split(maxsplit=3)
        if len(fields) != 4:
            raise SystemExit(f"SAFETY.md:{number}: expected path, tier, digest and reason: {line}")
        path, tier, digest, reason = fields
        if path in entries or tier not in {"[FV]", "[FUZZ]", "[TEST]", "[ARG]"} or not reason.strip():
            raise SystemExit(f"SAFETY.md:{number}: duplicate review or invalid tier for {path}")
        entries[path] = digest
actual = {}
for p in (root / "src").rglob("*"):
    if p.is_file() and not p.name.endswith(".spec.ts") and p.parent != root / "src/test":
        actual[p.relative_to(root).as_posix()] = hashlib.sha256(p.read_bytes()).hexdigest()
if not actual or entries != actual:
    raise SystemExit(f"review drift: {sorted(set(entries.items()) ^ set(actual.items()))}")
print(len(actual), "reviewed modules, zero drift")
