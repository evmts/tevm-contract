"""Run the axiom gate as verify.sh does, on build logs with and without a foreign axiom."""
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("check-axioms.py")
CLEAN = """ℹ [2/8] Replayed Dispatch
info: Dispatch.lean:24:0: 'exclusive' does not depend on any axioms
info: Dispatch.lean:25:0: 'Indexed.complete' depends on axioms: [propext,
 Classical.choice,
 Quot.sound]
Build completed successfully.
"""


class AxiomGateTest(unittest.TestCase):
    def run_gate(self, log):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "build.log"
            path.write_text(log)
            return subprocess.run([sys.executable, SCRIPT, path], capture_output=True, text=True)

    def test_standard_axioms_pass(self):
        self.assertEqual(self.run_gate(CLEAN).returncode, 0)

    def test_foreign_axiom_fails_and_is_named(self):
        result = self.run_gate(CLEAN + "info: Main.lean:33:0: 'groups_sound' depends on axioms: [propext, bogus]\n")
        self.assertEqual(result.returncode, 1)
        self.assertIn("groups_sound: bogus", result.stderr)

    def test_silent_log_fails(self):
        self.assertEqual(self.run_gate("Build completed successfully.\n").returncode, 1)


if __name__ == "__main__":
    unittest.main()
