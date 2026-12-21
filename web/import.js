// Import a Spotify playlist in the browser: read tracks, check each year on MusicBrainz (1 request/s), save as a local deck.
import { saveUserDeck } from "./common.js";
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SUFFIX = /\s*(?:-\s+|\()(?:\d{4}\s+)?(?:digital(?:ly)?\s+)?(?:remaster(?:ed)?|single version|radio edit|mono|stereo|album version|original mix)(?:\s+\d{4})?(?:\s+version)?\)?\s*$/i;
export const cleanTitle = t => { for (let n; (n = t.replace(SUFFIX, "")) !== t;) t = n; return t.trim(); };
export const playlistId = s => (s.match(/playlist[/:]([A-Za-z0-9]{10,})/) || s.trim().match(/^([A-Za-z0-9]{22})$/) || [])[1];
// Same rule as src/fix_years.py: MusicBrainz wins; flag when it differs by more than 1 year or has no match.
export const decide = (sp, mb) => !mb ? [sp, "no match"] : sp && Math.abs(sp - mb) > 1 ? [mb, "differs"] : [mb, ""];
console.assert(cleanTitle("Heroes - 2017 Remaster") === "Heroes" && playlistId("https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=x") === "37i9dQZF1DXcBWIGoYBM5M");
console.assert(decide(2011, 1969)[1] === "differs" && decide(2011, 2010)[1] === "" && decide(2011, 0)[1] === "no match");

let last = 0;
async function mb(path, params) {
  for (let a = 0; a < 6; a++) {
    await sleep(Math.max(0, last + 1050 - Date.now()));
    const r = await fetch("https://musicbrainz.org/ws/2" + path + "?" + new URLSearchParams({ ...params, fmt: "json" }));
    last = Date.now();
    if (r.status === 503 && a < 5) { await sleep(2000); continue; } // MusicBrainz's limiter 503s often
    if (r.status === 404) return {};
    if (!r.ok) throw new Error("MusicBrainz " + r.status);
    return r.json();
  }
}
const minYear = recs => Math.min(...recs.map(r => +(r["first-release-date"] || "").slice(0, 4)).filter(Boolean)); // Infinity if none
async function lookup(t) {
  try {
    if (t.isrc) { const y = minYear((await mb("/isrc/" + t.isrc, { inc: "artist-credits" })).recordings || []); if (y < Infinity) return y; }
    const a = t.artist.split(", ")[0], q = s => s.replace(/(["\\])/g, "\\$1");
    const recs = (await mb("/recording", { query: `recording:"${q(t.title)}" AND artist:"${q(a)}"`, limit: 25 })).recordings || [];
    const y = minYear(recs.filter(r => +r.score >= 90 && (r["artist-credit"] || []).some(c => (c.name || "").toLowerCase().includes(a.toLowerCase()))));
    return y < Infinity ? y : 0;
  } catch { return 0; } // network trouble counts as "no match"
}
async function readPlaylist(api, id) {
  const out = []; let path = `/playlists/${id}/items?limit=50`;
  while (path) {
    const p = await api(path);
    for (const e of p.items || []) {
      const it = e.item || {};
      if (it.type === "track" && it.id && !it.is_local && !out.some(x => x.id === it.id))
        out.push({ id: it.id, title: cleanTitle(it.name), artist: it.artists.map(a => a.name).join(", "), isrc: it.external_ids?.isrc || "", sp: +(it.album?.release_date || "").slice(0, 4) });
    }
    path = p.next ? p.next.replace("https://api.spotify.com/v1", "") : null;
  }
  return out;
}

export function setupImport(api, onSaved) {
  let stop = false;
  const st = m => { $("plst").textContent = m; };
  $("plskip").onclick = () => { stop = true; };
  $("plgo").onclick = async () => {
    const id = playlistId($("pl").value);
    if (!id) return st("Paste a Spotify playlist link.");
    $("plgo").disabled = true; $("plrev").innerHTML = ""; stop = false;
    try {
      st("Reading playlist…");
      const tracks = await readPlaylist(api, id);
      if (!tracks.length) throw new Error("No playable tracks found in that playlist.");
      const name = (await api(`/playlists/${id}?fields=name`).catch(() => null))?.name || "Playlist " + id.slice(0, 6);
      $("plskip").classList.remove("hidden");
      for (const [i, t] of tracks.entries()) {
        if (stop) { t.year = t.sp; t.flag = ""; continue; } // skipped check: keep Spotify's year
        st(`Checking years ${i + 1}/${tracks.length} (about ${Math.ceil((tracks.length - i) * 1.1)} s left)`);
        t.mb = await lookup(t);
        [t.year, t.flag] = decide(t.sp, t.mb);
      }
      $("plskip").classList.add("hidden");
      const flagged = tracks.filter(t => t.flag);
      st(`${tracks.length} songs. ${flagged.length ? "Check these years, then save:" : "All years confirmed."}`);
      $("plrev").innerHTML = flagged.map(t => `<div class="box"><span class="grow">${esc(t.artist)} – ${esc(t.title)}<small>Spotify ${t.sp || "?"} · MusicBrainz ${t.mb || "no match"}</small></span>
        <input type="number" inputmode="numeric" min="1900" max="2100" data-y="${t.id}" value="${t.year || ""}" aria-label="Year"></div>`).join("")
        + `<button id="plsave" class="btn">Save deck “${esc(name)}”</button>`;
      $("plsave").onclick = () => {
        for (const inp of $("plrev").querySelectorAll("[data-y]")) tracks.find(t => t.id === inp.dataset.y).year = +inp.value;
        const deck = tracks.filter(t => t.year >= 1900 && t.year <= 2100).map(t => ({ id: t.id, year: t.year, artist: t.artist, title: t.title }));
        const saved = saveUserDeck(id, name, deck); $("plrev").innerHTML = ""; st(`Saved “${saved}”: ${deck.length} songs (${tracks.length - deck.length} without a year left out).`);
        onSaved(id);
      };
    } catch (e) { st(e.message.startsWith("403") || /error 40[34]/.test(e.message) ? "Spotify wouldn't share that playlist. Spotify's own playlists can't be imported: copy the songs into your own playlist first. For a private one, clear site data and log in again." : e.message); }
    $("plskip").classList.add("hidden"); $("plgo").disabled = false;
  };
}
