"""Reject a theorem that rests on an axiom Lean does not ship. Reads `#print axioms` output from a build log."""
import re
import sys
from pathlib import Path

STANDARD = {"propext", "Classical.choice", "Quot.sound"}


def foreign_axioms(log: str) -> list[str]:
    reports = re.findall(r"'([^']+)' (?:depends on axioms: \[([^\]]*)\]|does not depend on any axioms)", log)
    if not reports:
        raise SystemExit("no axiom reports in the Lean build log")
    return [
        f"{theorem}: {axiom}"
        for theorem, names in reports
        for axiom in re.split(r"[,\s]+", names)
        if axiom and axiom not in STANDARD
    ]


if __name__ == "__main__":
    if found := foreign_axioms(Path(sys.argv[1]).read_text()):
        raise SystemExit("unproved axioms:\n" + "\n".join(found))
