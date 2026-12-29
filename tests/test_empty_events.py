import io
import json
from pathlib import Path
import runpy
import unittest
from unittest.mock import patch


class Refresh(unittest.TestCase):
    def test_empty_events_preserve_saved_deadline(self):
        root = Path(__file__).resolve().parents[1]
        target = root / "data" / "deadline.json"
        saved = {"next_gw": 18, "deadline": "2026-12-29T18:00:00Z",
                 "current_gw": 17, "current_avg": 52, "current_top": 132}
        files = {target: saved}

        def write(path, content, **kwargs):
            files[path] = json.loads(content)
            return len(content)

        with patch("urllib.request.urlopen", return_value=io.BytesIO(b'{"events":[]}')), \
             patch.object(Path, "write_text", write):
            try:
                runpy.run_path(str(root / "scripts" / "update_deadline.py"), run_name="__main__")
            except SystemExit as exit_status:
                self.assertEqual(exit_status.code, 0)
        self.assertEqual(files[target], saved)
