"""Minimal Spotify Web API client (Client Credentials). Run directly as a smoke test:
    python src/spotify.py <playlist-url-or-id>
"""
import base64
import re
import sys
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
API = "https://api.spotify.com/v1"


def load_env(path=ROOT / ".env"):
    if not path.exists():
        sys.exit(f"Missing {path}. Copy .env.example to .env and fill in SPOTIFY_CLIENT_ID / SPOTIFY_CLIENT_SECRET.")
    env = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if "=" in line and not line.lstrip().startswith("#"):
            k, v = line.split("=", 1)
            env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def get_token():
    env = load_env()
    auth = base64.b64encode(f"{env['SPOTIFY_CLIENT_ID']}:{env['SPOTIFY_CLIENT_SECRET']}".encode()).decode()
    r = requests.post("https://accounts.spotify.com/api/token",
                      data={"grant_type": "client_credentials"},
                      headers={"Authorization": f"Basic {auth}"}, timeout=20)
    r.raise_for_status()
    return r.json()["access_token"]


def playlist_id(url_or_id):
    m = re.search(r"playlist[/:]([A-Za-z0-9]{22})", url_or_id)
    return m.group(1) if m else url_or_id.strip()


def playlist_items(url_or_id, token):
    """Yield raw entries of GET /playlists/{id}/items (the entry's media object is under 'item')."""
    url = f"{API}/playlists/{playlist_id(url_or_id)}/items?limit=50"
    while url:
        r = requests.get(url, headers={"Authorization": f"Bearer {token}"}, timeout=20)
        if r.status_code != 200:
            sys.exit(f"Spotify API error {r.status_code} on {url}:\n{r.text}")
        page = r.json()
        yield from page.get("items", [])
        url = page.get("next")


if __name__ == "__main__":
    if len(sys.argv) != 2 or sys.argv[1] in ("-h", "--help"):
        sys.exit(__doc__)
    entries = list(playlist_items(sys.argv[1], get_token()))
    print(f"OK: {len(entries)} entries")
    if entries:
        e = entries[0]
        print("entry keys:", sorted(e))
        item = e.get("item") or e.get("track") or {}
        print("item keys:", sorted(item))
        print("album keys:", sorted(item.get("album", {})))
