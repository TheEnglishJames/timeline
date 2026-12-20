"""Fetch a Spotify playlist into data/songs.csv.

    python src/fetch_playlist.py <playlist-url-or-id> [--csv data/songs.csv]
"""
import argparse
import csv
import re

import spotify

FIELDS = ["track_id", "uri", "title_raw", "title", "artists", "isrc", "spotify_year",
          "musicbrainz_year", "final_year", "flag"]

# " - Remastered 2011", " - 2009 Remaster", " - Single Version", " - Mono", " (Remastered)" ...
_SUFFIX = re.compile(
    r"\s*(?:-\s+|\()(?:\d{4}\s+)?(?:digital(?:ly)?\s+)?(?:remaster(?:ed)?|single version|radio edit|mono|stereo"
    r"|album version|original mix)(?:\s+\d{4})?(?:\s+version)?\)?\s*$", re.I)


def clean_title(title):
    while (new := _SUFFIX.sub("", title)) != title:
        title = new
    return title.strip()


def fetch(url_or_id):
    rows, skipped, seen = [], [], set()
    for e in spotify.playlist_items(url_or_id, spotify.get_token()):
        it = e.get("item") or {}
        name = it.get("name") or "?"
        if e.get("is_local") or it.get("is_local"):
            skipped.append(f"local file: {name}")
        elif it.get("type") != "track":
            skipped.append(f"not a track ({it.get('type')}): {name}")
        elif not it.get("id") or it.get("is_playable") is False:
            skipped.append(f"unavailable: {name}")
        elif it["id"] in seen:
            skipped.append(f"duplicate: {name}")
        else:
            seen.add(it["id"])
            rows.append({
                "track_id": it["id"], "uri": it["uri"], "title_raw": name, "title": clean_title(name),
                "artists": ", ".join(a["name"] for a in it["artists"]),
                "isrc": it.get("external_ids", {}).get("isrc", ""),
                "spotify_year": (it["album"].get("release_date") or "")[:4],
            })
    return rows, skipped


def main():
    ap = argparse.ArgumentParser(description="Fetch a Spotify playlist into a songs CSV.")
    ap.add_argument("playlist", help="playlist URL or ID")
    ap.add_argument("--csv", default=str(spotify.ROOT / "data" / "songs.csv"), help="output CSV")
    a = ap.parse_args()
    rows, skipped = fetch(a.playlist)
    with open(a.csv, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, FIELDS)
        w.writeheader()
        w.writerows(rows)
    for s in skipped:
        print("skipped", s)
    print(f"wrote {a.csv} ({len(rows)} songs, {len(skipped)} skipped)")


assert clean_title("Here Comes The Sun - Remastered 2009") == "Here Comes The Sun"
assert clean_title("Heroes - 2017 Remaster") == "Heroes"
assert clean_title("Wonderwall (Remastered)") == "Wonderwall"
assert clean_title("Song 2 - Single Version") == "Song 2"
assert clean_title("Help! - Mono") == "Help!"
assert clean_title("Lean On (feat. MØ & DJ Snake)") == "Lean On (feat. MØ & DJ Snake)"

if __name__ == "__main__":
    main()
