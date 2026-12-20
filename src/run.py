"""Whole pipeline: playlist -> songs.csv -> year fix -> cards.pdf + deck.json.

    python src/run.py <playlist-url-or-id>
"""
import subprocess
import sys
from pathlib import Path

SRC = Path(__file__).resolve().parent

if len(sys.argv) != 2 or sys.argv[1] in ("-h", "--help"):
    sys.exit(__doc__)

steps = [["fetch_playlist.py", sys.argv[1]], ["fix_years.py"], ["make_cards.py"]]
for script, *args in steps:
    if not (SRC / script).exists():
        print(f"skipping {script} (not built yet)")
        continue
    subprocess.run([sys.executable, str(SRC / script), *args], check=True)
