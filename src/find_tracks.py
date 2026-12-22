"""Resolve "Artist - Title" lines to Spotify tracks; writes <list>.csv next to each list (input for fix_years.py).

    python src/find_tracks.py data/lists/*.txt
"""
import argparse
import csv
import re
import time
import unicodedata
from pathlib import Path

import requests

import spotify
from fetch_playlist import FIELDS, clean_title

VARIANT = re.compile(r"\b(live|karaoke|remix|mix|instrumental|acoustic|sped up|slowed|re-?recorded|cover|tribute)\b", re.I)


def norm(s):
    s = unicodedata.normalize("NFKD", s.replace("&", "and")).lower()
    return "".join(c for c in s if c.isalnum())


def base(title):  # drop "(feat. ...)" and " - From ..." tails
    return norm(re.split(r"\s+-\s+|\s+[(\[]", clean_title(title))[0]) or norm(title)


def matches(artist, title, item):
    names = [norm(a["name"]) for a in item["artists"]]
    want, got, t = norm(artist), base(item["name"]), base(title)
    if not any(n and (n in want or want in n) for n in names):
        return False
    return got.startswith(t) or t.startswith(got)


def best(artist, title, items):
    """Original versions before variants, then the earliest release."""
    ok = [i for i in items if matches(artist, title, i)]
    wanted = bool(VARIANT.search(title))
    ok.sort(key=lambda i: (bool(VARIANT.search(i["name"])) != wanted, i["album"].get("release_date") or "9999"))
    return ok[0] if ok else None


def search(q, token):
    for _ in range(6):
        try:
            r = requests.get(spotify.API + "/search", params={"q": q, "type": "track", "limit": 10, "market": "DE"},
                             headers={"Authorization": f"Bearer {token}"}, timeout=20)
        except requests.RequestException:
            time.sleep(3)
            continue
        if r.status_code == 429:
            wait = int(r.headers.get("Retry-After", 5))
            if wait > 120:
                raise SystemExit(f"Spotify rate limit: retry after {wait} s")
            time.sleep(wait + 1)
            continue
        if r.status_code != 200:
            raise SystemExit(f"Spotify search error {r.status_code}: {r.text}")
        return r.json()["tracks"]["items"]
    raise SystemExit("Spotify search keeps rate limiting")


_it = lambda n, a, d: {"name": n, "artists": [{"name": a}], "album": {"release_date": d}}
assert best("a-ha", "Take On Me", [_it("Take On Me - Live", "a-ha", "1984"), _it("Take on Me - 2015 Remaster", "a-ha", "2015"),
                                   _it("Take On Me", "a-ha", "1985")])["album"]["release_date"] == "1985"
assert best("Nena", "99 Luftballons", [_it("99 Luftballons", "Goldfinger", "2000")]) is None


def main():
    ap = argparse.ArgumentParser(description="Resolve song lists to Spotify tracks.")
    ap.add_argument("lists", nargs="+", help="text files with one 'Artist - Title' per line")
    a = ap.parse_args()
    token = spotify.get_token()
    for path in map(Path, a.lists):
        rows, seen, missing = [], set(), []
        for line in filter(str.strip, path.read_text(encoding="utf-8").splitlines()):
            artist, title = line.strip().split(" - ", 1)
            it = best(artist, title, search(f"{artist} {title}", token))
            if not it:
                missing.append(line)
                continue
            if it["id"] in seen:
                continue
            seen.add(it["id"])
            rows.append({"track_id": it["id"], "uri": it["uri"], "title_raw": it["name"], "title": clean_title(it["name"]),
                         "artists": ", ".join(x["name"] for x in it["artists"]),
                         "isrc": it.get("external_ids", {}).get("isrc", ""),
                         "spotify_year": (it["album"].get("release_date") or "")[:4]})
        with open(path.with_suffix(".csv"), "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, FIELDS)
            w.writeheader()
            w.writerows(rows)
        print(f"{path.stem}: {len(rows)} found, {len(missing)} missing", flush=True)
        for m in missing:
            print("  missing:", m, flush=True)


if __name__ == "__main__":
    main()
