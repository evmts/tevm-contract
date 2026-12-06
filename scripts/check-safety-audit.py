"""Require a reviewed digest for each production module and its rationale."""
import hashlib
from pathlib import Path

lines = Path("SAFETY.md").read_text().splitlines()
entries = {}
for line in lines:
    if line.startswith("src/"):
        path, tier, digest, reason = line.split(" ", 3)
        if path in entries or tier not in {"[FV]", "[FUZZ]", "[TEST]", "[ARG]"} or not reason.strip():
            raise SystemExit(line)
        entries[path] = digest
actual = {}
for p in Path("src").rglob("*"):
    if p.is_file() and not p.name.endswith(".spec.ts") and p.parent != Path("src/test"):
        actual[str(p)] = hashlib.sha256(p.read_bytes()).hexdigest()
if not actual or entries != actual:
    raise SystemExit(f"review drift: {sorted(set(entries.items()) ^ set(actual.items()))}")
print(len(actual), "reviewed modules, zero drift")
