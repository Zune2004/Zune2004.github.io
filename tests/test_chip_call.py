"""chip_call(report) reads the chip advice and, for wildcard and free hit, the 15 names. Run: python -m unittest tests/test_chip_call.py"""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from update_data import chip_call

HEAD = "CHIPS left in this window (GW1-19, use them or lose them): wildcard, freehit, bboost\n  wildcard  worth   8.0 xP this week\n"
NAMES = ["Raya", "Petrović", "B.Fernandes", "Thomas-Asante", "Groß"]


class ChipCall(unittest.TestCase):
    def test_wildcard_and_free_hit_carry_their_squad(self):
        for bot, shown in (("wildcard", "play wildcard"), ("freehit", "play free hit")):
            report = f"{HEAD}  -> PLAY {bot.upper()}\n  {bot} squad: {', '.join(NAMES)}\n\nnext part\n"
            self.assertEqual(chip_call(report), (shown, NAMES))

    def test_other_advice_has_no_squad(self):
        for line, shown in (("  -> PLAY BBOOST\n", "play bench boost"), ("  -> PLAY 3XC\n", "play triple captain"),
                            ("  -> hold all chips\n", "hold all chips"), ("", "see report")):
            self.assertEqual(chip_call(HEAD + line), (shown, None))

    def test_missing_squad_line_is_not_an_error(self):
        self.assertEqual(chip_call(HEAD + "  -> PLAY WILDCARD\n"), ("play wildcard", None))


if __name__ == "__main__":
    unittest.main()
