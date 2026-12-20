# Project: Year Drop (music timeline game)

Private, non-commercial music party game for friends. Never use the name, logo or card layout of Hitster. Name: "Year Drop" (repo name stays `timeline`).

## Game rules
- A deck is a list of songs: title, artist, original release year, Spotify track id.
- Each team has a timeline of cards sorted by year; starts with 1 revealed random card.
- On a turn a hidden song plays; the team places it (before/between/after). Reveal: correct placement keeps the card, wrong is discarded. Same year as a neighbour counts as correct on either side.
- First team to N cards wins (default 10).
- Optional bonus (off by default): guess the exact year (picker starts mid-gap, "No guess" allowed); exact match earns a token; a token can be spent to skip a song.

## Phases (finish and test each before the next)
1. **Card generator** (`src/`): Spotify playlist -> `data/songs.csv` -> `out/cards.pdf` (A4, 3x3, 63x88 mm, crop marks, duplex-aligned backs, long-edge default, `--flip short`, `--back-offset-x/-y`), `out/alignment_test.pdf`, `out/deck.json`. Front: only QR to `https://open.spotify.com/track/<id>`. Back: year (large), artist(s), title (Arial TTF).
2. **Year correction** (`src/fix_years.py`): MusicBrainz ISRC lookup, fallback recording search (score >= 90, artist match, earliest date). 1 req/s, proper User-Agent. CSV columns `spotify_year, musicbrainz_year, final_year, flag`. Flag diff > 1 or no match. `data/overrides.csv` (`track_id,year,title,artist,note`) always wins. PDF uses `final_year` only.
3. **Two-device party mode** (`web/`, static, no build, GitHub Pages): device A `deck.html` shows deck QRs one at a time; device B `index.html` = Spotify PKCE login (host only), scan (BarcodeDetector / jsQR fallback) or draw, Web Playback SDK with metadata hidden until Reveal, teams (2-8) setup, timelines, scoring, win, localStorage persistence, Wake Lock. Android + iOS. English UI.

## Design (approved 2026-12-20, canvas https://claude.ai/artifact/JtmHGsnCBid2dVLHVBijaM)
- Colours: Night #15131F, Coral #FF6B5B (actions), Chalk #F4F1FA, Surface #262236. Correct green #3DDC97, wrong #FF4D6D.
- Decade colours screen / print: 50s #9DBB54/#5C7A1E, 60s #F28C38/#B35A0E, 70s #C99A6B/#7E5531, 80s #F25CA2/#B81F6A, 90s #5B9BFF/#1F5BC4, 00s #2EC4B6/#0E7C72, 10s #A47CFF/#6534D9, 20s #FFC233/#A86F00.
- Bebas Neue (OFL, `web/fonts/`, used by app and `make_cards.py`; no Google Fonts) for years and logo; system UI for app text; Arial on card text.
- Timeline = vertical metro line, gaps 10 px/year (52-120 px), line colour changes at decade boundaries. Team symbols ● ▲ ■ ◆ ★ ✚ ⬢ ♥. End screen = route map of all teams on one year axis.
- Cards: front QR + coral marker; back decade bar + year in print shade.

## Spotify API facts (verified Dec 2026; re-check docs before changing API code)
- Dev mode = "Personal tier": owner needs Premium, owner + 5 allowlisted users.
- Use `GET /playlists/{id}/items` (`/tracks` removed); entry field is `item` (was `track`).
- Spotify editorial playlists are blocked; use user-owned playlists.
- Whether Client Credentials can read playlist items must be tested; on 403 stop and ask (fallback: PKCE loopback `http://127.0.0.1:8888/callback`).

## Status (2026-12-20, end of design session)
- Phase 1 done: `python src/run.py <playlist-url>` -> `data/songs.csv`, `out/cards.pdf`, `out/alignment_test.pdf` (`make_cards.py --test`), `out/deck.json` (incl. `qr` SVG path + `qr_size` for device A). Client Credentials works for user-owned playlists.
- Phase 2 done: `src/fix_years.py` (ISRC lookup, then search; retries MusicBrainz 503s up to 5x; CSV is the cache, `--refresh`). Test playlist: 140 songs, 18 years changed, 7 flagged `year_diff`, overrides.csv still empty.
- Phase 3 step 1 + 2 built and live; Year Drop design applied 2026-12-20 (screens checked as headless screenshots only); user reports "seems to work" (not yet fully tested on Android + iOS).
- Hosting: public repo `TheEnglishJames/timeline`, GitHub Pages from `main` root (no Actions: gh token lacks `workflow` scope). App: `https://theenglishjames.github.io/timeline/web/`, device A: `.../web/deck.html`.
- Spotify redirect URIs registered: `https://theenglishjames.github.io/timeline/web/`, `http://127.0.0.1:5173/`, `http://127.0.0.1:8888/callback`. App sends folder URL (strips `index.html`).
- Updating the web deck: run pipeline, then `cp out/deck.json web/decks/default.json` (more decks: add file + list it in `web/decks/decks.json`), commit, push.
- After a push, Pages may not rebuild on its own: `gh api -X POST repos/TheEnglishJames/timeline/pages/builds`.
- Visual check without a phone: headless Chrome screenshots work only inside a 390 px iframe (Windows min window width ~500 px); headless Chrome cannot render PDFs.
- Local test: `python -m http.server 5173 --bind 127.0.0.1 --directory web`.
- Web tests: `node web/game.test.mjs`. Python self-checks are module-level asserts; `python src/make_cards.py --selftest`.

## Open items
- Real-device test on Android and iOS of the new Year Drop design (metro line with many cards, year picker, route map): scan (jsQR fallback on iOS), audio start tap, lock-screen masking, resume mid-turn, 8-team layout, Skip token flow.
- Review the 7 flagged songs; add corrections to `data/overrides.csv`.
- Look over the new card design in `out/cards.pdf` (decade bar, Bebas year, front marker). Print `out/alignment_test.pdf` duplex and set `--back-offset-x/-y` if needed; check QR scan from printed cards.
- Old saved games (before the design) resume without team symbols; harmless.
- Decide: should "New game" reset the deck's played list (currently it doesn't; localStorage `played:<deck>`).

## Working rules
- Python 3, deps only: requests, qrcode[pil], reportlab. Ask before adding others (jsQR approved for phase 3).
- Secrets in `.env` (never committed). Scripts small, CLI with `--help`; `python src/run.py <playlist-url>` runs everything.
- After each phase run on a ~10-song test playlist and show output.
- Do not invent API behaviour; if an endpoint fails or differs from docs, say so and stop.
- No tracking, no analytics, no own accounts.
