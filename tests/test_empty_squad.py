import unittest
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from update_data import chip_call


class Squad(unittest.TestCase):
    def test_empty_squad_stops_at_line_end(self):
        report = ("CHIPS left in this window (GW1-19): wildcard\n"
                  "  -> PLAY WILDCARD\n  wildcard squad:   \n\n"
                  "STARTING XI (expected 59.3 pts)\n")
        self.assertEqual(chip_call(report), ("play wildcard", None))
