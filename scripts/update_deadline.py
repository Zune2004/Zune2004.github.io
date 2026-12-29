"""Write data/deadline.json with the next FPL deadline from the public FPL API (no key needed).
Run daily by .github/workflows/deadline.yml; keeps the old file if the API is unreachable."""
import json
import urllib.request
from tempfile import NamedTemporaryFile
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / "data" / "deadline.json"
req = urllib.request.Request("https://fantasy.premierleague.com/api/bootstrap-static/", headers={"User-Agent": "Mozilla/5.0"})
try:
    events = json.load(urllib.request.urlopen(req, timeout=30))["events"]
except Exception as e:  # FPL sometimes blocks or rate-limits; the site shows the last good value
    print("FPL API unreachable, keeping old deadline:", e)
    raise SystemExit(0)
nxt = next((e for e in events if e.get("is_next")), None)
cur = next((e for e in events if e.get("is_current")), None)
if not events or (not nxt and not cur and not events[-1].get("finished")):
    print("No usable FPL events, keeping old deadline")
    raise SystemExit(0)
data = {
    "next_gw": nxt and nxt["id"],
    "deadline": nxt and nxt["deadline_time"],
    "current_gw": cur and cur["id"],
    "current_avg": cur and cur.get("average_entry_score"),
    "current_top": cur and cur.get("highest_score"),
}
tmp = NamedTemporaryFile("w", dir=OUT.parent, encoding="utf-8", delete=False)
pending = Path(tmp.name)
try:
    with tmp:
        json.dump(data, tmp, indent=2)
    pending.replace(OUT)
finally:
    pending.unlink(missing_ok=True)
print(data)
