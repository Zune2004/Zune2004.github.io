import io
import json
import runpy
import sys
import unittest
from contextlib import redirect_stdout
from pathlib import Path
from uuid import uuid4
from unittest.mock import patch

scripts = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(scripts))
from update_data import chip_call


class Snapshot(unittest.TestCase):
    def test_same_line_free_hit_and_split_advice(self):
        self.assertEqual(chip_call("-> PLAY FREEHIT\r\nfreehit squad:\tA, B\r\n"),
                         ("play free hit", ["A", "B"]))
        self.assertEqual(chip_call("->\nPLAY WILDCARD"), ("see report", None))

    def test_incomplete_season_and_finished_final_week(self):
        folder = scripts.parent / str(uuid4())
        folder.mkdir()
        self.addCleanup(folder.rmdir)
        script = Path(folder) / "scripts" / "update_deadline.py"
        script.parent.mkdir()
        self.addCleanup(script.parent.rmdir)
        self.addCleanup(script.unlink, missing_ok=True)
        script.write_bytes((scripts / script.name).read_bytes())
        target = Path(folder) / "data" / "deadline.json"
        target.parent.mkdir()
        self.addCleanup(target.parent.rmdir)
        self.addCleanup(target.unlink, missing_ok=True)
        target.write_text('{"next_gw":18}')
        for events in [[], [{"id": 18, "finished": False}], [{"id": 38, "finished": True}]]:
            response = io.BytesIO(json.dumps({"events": events}).encode())
            output = io.StringIO()
            with patch("urllib.request.urlopen", return_value=response), redirect_stdout(output):
                if not events or not events[-1]["finished"]:
                    with self.assertRaises(SystemExit) as status:
                        runpy.run_path(str(script))
                    self.assertEqual(status.exception.code, 0)
                    self.assertEqual(output.getvalue(), "No usable FPL events, keeping old deadline\n")
                    self.assertEqual(target.read_text(), '{"next_gw":18}')
                else:
                    runpy.run_path(str(script))
                    self.assertEqual(json.loads(target.read_text()), {
                        "next_gw": None, "deadline": None, "current_gw": None,
                        "current_avg": None, "current_top": None})
            self.assertEqual(list(target.parent.iterdir()), [target])
