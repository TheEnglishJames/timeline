"""Whole pipeline: playlist -> songs.csv -> year fix -> out/deck.json.

    python src/run.py <playlist-url-or-id>
"""
import subprocess
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent

if len(sys.argv) != 2 or sys.argv[1] in ("-h", "--help"):
    sys.exit(__doc__)

steps = [["fetch_playlist.py", sys.argv[1]], ["fix_years.py"]]
for script, *args in steps:
    if not (SRC / script).exists():
        print(f"skipping {script} (not built yet)")
        continue
    subprocess.run([sys.executable, str(SRC / script), *args], check=True)

sys.path.insert(0, str(SRC))
from make_cards import read_songs, write_deck  # noqa: E402

write_deck(read_songs("data/songs.csv"))
print("wrote out/deck.json")
