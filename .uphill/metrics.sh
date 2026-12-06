set -eu
python3 scripts/check-safety-audit.py
echo 'reviewed src pass' >> "$UPHILL_METRICS"
python3 verify/smt/run_smt_suite.py --check
echo 'modeled verify pass' >> "$UPHILL_METRICS"
