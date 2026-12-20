# Project: Timeline Music Game

Private, non-commercial music party game for friends. Never use the name, logo or card layout of Hitster. Working name: "Timeline".

## Game rules
- A deck is a list of songs: title, artist, original release year, Spotify track id.
- Each team has a timeline of cards sorted by year; starts with 1 revealed random card.
- On a turn a hidden song plays; the team places it (before/between/after). Reveal: correct placement keeps the card, wrong is discarded. Same year as a neighbour counts as correct on either side.
- First team to N cards wins (default 10).
- Optional bonus (off by default): artist + title correct earns a token; a token can be spent to skip a song.

## Phases (finish and test each before the next)
1. **Card generator** (`src/`): Spotify playlist -> `data/songs.csv` -> `out/cards.pdf` (A4, 3x3, 63x88 mm, crop marks, duplex-aligned backs, long-edge default, `--flip short`, `--back-offset-x/-y`), `out/alignment_test.pdf`, `out/deck.json`. Front: only QR to `https://open.spotify.com/track/<id>`. Back: year (large), artist(s), title (Arial TTF).
2. **Year correction** (`src/fix_years.py`): MusicBrainz ISRC lookup, fallback recording search (score >= 90, artist match, earliest date). 1 req/s, proper User-Agent. CSV columns `spotify_year, musicbrainz_year, final_year, flag`. Flag diff > 1 or no match. `data/overrides.csv` (`track_id,year,title,artist,note`) always wins. PDF uses `final_year` only.
3. **Two-device party mode** (`web/`, static, no build, GitHub Pages): device A `deck.html` shows deck QRs one at a time; device B `index.html` = Spotify PKCE login (host only), scan (BarcodeDetector / jsQR fallback) or draw, Web Playback SDK with metadata hidden until Reveal, teams (2-8) setup, timelines, scoring, win, localStorage persistence, Wake Lock. Android + iOS. English UI.

## Spotify API facts (verified Dec 2026; re-check docs before changing API code)
- Dev mode = "Personal tier": owner needs Premium, owner + 5 allowlisted users.
- Use `GET /playlists/{id}/items` (`/tracks` removed); entry field is `item` (was `track`).
- Spotify editorial playlists are blocked; use user-owned playlists.
- Whether Client Credentials can read playlist items must be tested; on 403 stop and ask (fallback: PKCE loopback `http://127.0.0.1:8888/callback`).

## Working rules
- Python 3, deps only: requests, qrcode[pil], reportlab. Ask before adding others (jsQR approved for phase 3).
- Secrets in `.env` (never committed). Scripts small, CLI with `--help`; `python src/run.py <playlist-url>` runs everything.
- After each phase run on a ~10-song test playlist and show output.
- Do not invent API behaviour; if an endpoint fails or differs from docs, say so and stop.
- No tracking, no analytics, no own accounts.
