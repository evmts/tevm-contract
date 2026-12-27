import argparse
import hashlib
import json
import subprocess
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument("--check", action="store_true", help="verify pins and solve without writing")
parser.parse_args()
root = Path("verify/smt")
files = sorted(Path("src").rglob("*.js"))
proofs = sorted((root / "proofs").glob("*.smt2"))
if [p.stem for p in proofs] != ["action", "dispatch", "selector"]:
    raise SystemExit("unexpected proof inventory")
pins = json.loads((root / "model_pins.json").read_text())
if pins != {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files + proofs}:
    raise SystemExit("model drift")
for proof in proofs:
    run = subprocess.run(["z3", str(proof)], capture_output=True, text=True, timeout=15, check=True)
    if run.stderr or run.stdout.split() != ["sat", "unsat"]:
        raise SystemExit(f"{proof}: {run}")
print(len(files), "source pins,", len(proofs), "proofs")
