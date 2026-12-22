"""Fill musicbrainz_year / final_year / flag in data/songs.csv, applying data/overrides.csv.

    python src/fix_years.py [--csv data/songs.csv] [--overrides data/overrides.csv] [--refresh]
"""
import argparse
import csv
import re
import sys
import time
from pathlib import Path

import requests

from fetch_playlist import FIELDS

ROOT = Path(__file__).resolve().parent.parent
MB = "https://musicbrainz.org/ws/2"
HEADERS = {"User-Agent": "YearDropCardGen/0.1 ( private-noncommercial )"}
_last = 0.0


def mb_get(path, **params):
    global _last
    for attempt in range(6):  # MB's global limiter 503s often; spec said once, in practice needs more
        time.sleep(max(0, _last + 1.05 - time.monotonic()))
        try:
            r = requests.get(MB + path, params={**params, "fmt": "json"}, headers=HEADERS, timeout=30)
        except requests.RequestException:
            if attempt == 5:
                raise
            time.sleep(2)
            continue
        finally:
            _last = time.monotonic()
        if r.status_code >= 500 and attempt < 5:
            time.sleep(3 * (attempt + 1))
            continue
        # unknown ISRC, or MB keeps failing: no result; an empty musicbrainz_year is retried on the next run
        if r.status_code == 404 or r.status_code >= 500:
            return {}
        r.raise_for_status()
        return r.json()


def min_year(recordings):
    years = [r["first-release-date"][:4] for r in recordings if r.get("first-release-date")]
    return min(years) if years else ""


def lucene(s):
    return re.sub(r'(["\\])', r"\\\1", s)


def lookup(row):
    if row["isrc"]:
        y = min_year(mb_get(f"/isrc/{row['isrc']}", inc="artist-credits").get("recordings", []))
        if y:
            return y
    artist = row["artists"].split(", ")[0]
    q = f'recording:"{lucene(row["title"])}" AND artist:"{lucene(artist)}"'
    recs = mb_get("/recording", query=q, limit=25).get("recordings", [])
    return min_year([r for r in recs if int(r.get("score", 0)) >= 90 and any(
        artist.lower() in c.get("name", "").lower() for c in r.get("artist-credit", []))])


def decide(row, override):
    sp, mb = row["spotify_year"], row["musicbrainz_year"]
    if override.get("year"):
        return override["year"], "override"
    if not mb:
        return sp, "no_mb_match"
    if sp and abs(int(sp) - int(mb)) > 1:
        return mb, "year_diff"
    return mb, ""


def save(path, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, FIELDS)
        w.writeheader()
        w.writerows(rows)


def main():
    ap = argparse.ArgumentParser(description="Look up MusicBrainz years and compute final_year/flag.")
    ap.add_argument("--csv", default=str(ROOT / "data" / "songs.csv"), help="songs CSV (edited in place)")
    ap.add_argument("--overrides", default=str(ROOT / "data" / "overrides.csv"), help="overrides CSV")
    ap.add_argument("--refresh", action="store_true", help="re-look-up rows that already have a musicbrainz_year")
    a = ap.parse_args()
    with open(a.csv, newline="", encoding="utf-8-sig") as f:
        rows = list(csv.DictReader(f))
    ovr = {}
    if Path(a.overrides).exists():
        with open(a.overrides, newline="", encoding="utf-8-sig") as f:
            ovr = {r["track_id"]: {k: v.strip() for k, v in r.items() if v and v.strip()} for r in csv.DictReader(f)}

    todo = [r for r in rows if a.refresh or not r["musicbrainz_year"]]
    try:
        for i, r in enumerate(todo, 1):
            r["musicbrainz_year"] = lookup(r)
            print(f"[{i}/{len(todo)}] {r['artists']} - {r['title']}: spotify {r['spotify_year']} -> mb {r['musicbrainz_year'] or '?'}", flush=True)
            if i % 10 == 0:
                save(a.csv, rows)
    finally:
        save(a.csv, rows)  # keep progress on Ctrl+C / errors

    bad = []
    for r in rows:
        o = ovr.get(r["track_id"], {})
        r["final_year"], r["flag"] = decide(r, o)
        r["title"] = o.get("title", r["title"])
        r["artists"] = o.get("artist", r["artists"])
        if r["flag"] in ("no_mb_match", "year_diff"):
            bad.append(r)
    save(a.csv, rows)
    for r in bad:
        print(f"{r['flag']}: {r['track_id']} | {r['artists']} - {r['title']} | spotify {r['spotify_year']} | mb {r['musicbrainz_year'] or '-'}")
    print(f"{len(bad)} flagged song(s) need review")


_row = {"spotify_year": "2011", "musicbrainz_year": "1969"}
assert decide(_row, {"year": "1970"}) == ("1970", "override")
assert decide(_row, {}) == ("1969", "year_diff")
assert decide({"spotify_year": "2011", "musicbrainz_year": "2010"}, {}) == ("2010", "")
assert decide({"spotify_year": "2011", "musicbrainz_year": ""}, {}) == ("2011", "no_mb_match")

if __name__ == "__main__":
    main()
