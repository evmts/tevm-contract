set -euo pipefail
python3 scripts/check-safety-audit.py
python3 scripts/test-check-axioms.py
python3 verify/smt/run_smt_suite.py --check
pins=verify/smt/model_pins.json
cp "$pins" "$pins.bak"
trap 'mv "$pins.bak" "$pins"' EXIT
sed '2s/": "/": "0/' "$pins.bak" > "$pins"
if python3 verify/smt/run_smt_suite.py --check; then exit 1; fi
mv "$pins.bak" "$pins"
trap - EXIT
log=$(mktemp)
trap 'rm -f "$log"' EXIT
(cd verify/lean && lake build) 2>&1 | tee "$log"
if grep -E "warning:|sorryAx" "$log"; then exit 1; fi
python3 scripts/check-axioms.py "$log"
node verify/oracle.ts
node bench/parity.ts
