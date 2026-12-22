import { CLIENT_ID } from "./config.js";
import { setupLibrary, keepAwake } from "./common.js";
import { setupImport } from "./import.js";
import * as G from "./game.js";
import * as S from "./show.js";
const $ = id => document.getElementById(id);
// Spotify needs an exact match: always send the folder URL, never ".../index.html".
const REDIRECT = location.origin + location.pathname.replace(/index\.html$/, "");
const SCOPE = "streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state playlist-read-private playlist-read-collaborative";
const TOKEN_URL = "https://accounts.spotify.com/api/token";
const err = m => { $("err").textContent = m || ""; };
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function tokenReq(params) {
  const r = await fetch(TOKEN_URL, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: CLIENT_ID, ...params }) });
  if (!r.ok) throw new Error("Login failed (" + r.status + "): " + await r.text());
  const j = await r.json();
  localStorage.setItem("token", j.access_token);
  if (j.refresh_token) localStorage.setItem("refresh", j.refresh_token);
  localStorage.setItem("exp", Date.now() + (j.expires_in - 60) * 1000);
}
async function login() {
  const v = b64(crypto.getRandomValues(new Uint8Array(48)));
  sessionStorage.setItem("verifier", v);
  const ch = b64(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)));
  location.href = "https://accounts.spotify.com/authorize?" + new URLSearchParams({ client_id: CLIENT_ID, response_type: "code",
    redirect_uri: REDIRECT, scope: SCOPE, code_challenge_method: "S256", code_challenge: ch });
}
async function getToken() {
  if (Date.now() > +localStorage.getItem("exp")) {
    const rt = localStorage.getItem("refresh");
    if (!rt) throw new Error("Not logged in");
    await tokenReq({ grant_type: "refresh_token", refresh_token: rt });
  }
  return localStorage.getItem("token");
}
async function api(path, opt = {}) {
  const r = await fetch("https://api.spotify.com/v1" + path, { ...opt, headers: { Authorization: "Bearer " + await getToken(), "Content-Type": "application/json" } });
  if (r.status === 403) throw new Error("403: this account is not on the app's allowlist, or is not Premium.");
  if (!r.ok && r.status !== 204) throw new Error("Spotify error " + r.status);
  return r.status === 204 ? null : r.json().catch(() => null);
}

// --- look ---
const SYMS = ["●", "▲", "■", "◆", "★", "✚", "⬢", "♥"];
const PAL = { 1950: "#9DBB54", 1960: "#F28C38", 1970: "#C99A6B", 1980: "#F25CA2", 1990: "#5B9BFF", 2000: "#2EC4B6", 2010: "#A47CFF", 2020: "#FFC233" };
const col = y => PAL[Math.floor(y / 10) * 10] || "#B9B3C9";
const PIN = '<svg class="pin" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 1C6 1 1 6 1 12c0 8 11 17 11 17s11-9 11-17C23 6 18 1 12 1z" fill="#FF6B5B" stroke="#15131F" stroke-width="2"/><circle cx="12" cy="12" r="4" fill="#15131F"/></svg>';
const PAUSE = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><rect x="4" y="3" width="4" height="14" rx="1" fill="currentColor"/><rect x="12" y="3" width="4" height="14" rx="1" fill="currentColor"/></svg>';
const PLAY = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3l12 7-12 7z" fill="currentColor"/></svg>';
const XSVG = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 4l10 10M14 4L4 14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
const OK = '<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#3DDC97"/><path d="M8 14.5l4 4 8-9" stroke="#0B2A22" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const BAD = '<svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#FF4D6D"/><path d="M9.5 9.5l9 9M18.5 9.5l-9 9" stroke="#2A0710" stroke-width="3" stroke-linecap="round"/></svg>';
const SPK = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>';
const SND = on => SPK + (on ? '<path d="M16 8.5a5 5 0 010 7M18.5 6a8.5 8.5 0 010 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/></svg>' : '<path d="M16 9l5 6M21 9l-5 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>');
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const tn = t => `${t.sym || ""} ${esc(t.name)}`.trim();
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const NOW = new Date().getFullYear();

// --- state ---
let deck = [], deckName = "", g = null, needsPlay = false, lib = null;
function renderTot() { // song total of the selected playlists, warns when the pool looks small
  const c = lib?.current(); if (!c) return;
  const n = c.deck.length, small = n < setupTeams.length * winVal * 2;
  $("libtot").textContent = `${c.count} playlist${c.count === 1 ? "" : "s"} · ${n} unique songs` + (small ? ` · ⚠ small pool for ${setupTeams.length} teams × ${winVal} cards` : "");
  $("libtot").style.color = small || !c.count ? "var(--coral)" : "";
}
let setupTeams = [{ name: "Team 1", sym: "●", members: "" }, { name: "Team 2", sym: "▲", members: "" }], winVal = 10;
let askResume = false, placing = false, paused = false, intro = false, busy = false, cap = ""; // cap = the host's current line
let objAsk = false, objDone = false, ev = false, awList = null, awI = 0; // objection window, everybody-plays cover, awards ceremony
const playedKey = () => "played:" + deckName;
const played = () => JSON.parse(localStorage.getItem(playedKey()) || "[]");
const markPlayed = id => { const p = played(); if (!p.includes(id)) { p.push(id); localStorage.setItem(playedKey(), JSON.stringify(p)); } };

// --- player ---
let player, deviceId, ready;
const hideMeta = () => { if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: "Year Drop", artist: "?" }); };
S.hook.duck = on => { try { player?.setVolume(on ? .15 : .8)?.catch?.(() => {}); } catch {} };
function initPlayer() {
  ready = new Promise(res => {
    const make = () => {
      player = new Spotify.Player({ name: "Year Drop", getOAuthToken: async cb => cb(await getToken()), volume: 0.8 });
      player.addListener("ready", ({ device_id }) => { deviceId = device_id; res(); });
      player.addListener("player_state_changed", s => {
        hideMeta(); if (!s) return;
        paused = s.paused;
        $("game").classList.toggle("paused", paused); // patch in place: a full render would replay animations
        const pp = $("pp");
        if (pp) { pp.innerHTML = paused ? PLAY : PAUSE; pp.setAttribute("aria-label", paused ? "Resume" : "Pause"); }
      });
      player.addListener("account_error", () => err("Premium account required."));
      player.addListener("authentication_error", e => err("Auth error: " + e.message));
      player.addListener("initialization_error", e => err("Init error: " + e.message));
      player.addListener("playback_error", e => err("Playback error: " + e.message));
    };
    window.Spotify ? make() : (window.onSpotifyWebPlaybackSDKReady = make);
  });
}
async function startAudio() {
  try { player.activateElement(); if (!await player.connect()) return err("Could not connect player."); await ready; render(); }
  catch (e) { err(e.message); }
}
async function play(id, replay) {
  err("");
  if (!deviceId) return err("Tap 'Tap to start audio' first.");
  try {
    await api("/me/player/play?device_id=" + deviceId, { method: "PUT", body: JSON.stringify({ uris: ["spotify:track:" + id] }) });
  } catch (e) { return err(e.message); }
  hideMeta(); needsPlay = false;
  if (!replay) { g.song = id; g.gap = null; g.guess = null; placing = false; objAsk = objDone = ev = false; cap = S.say("playing"); }
  save(); markPlayed(id); render();
  if (g.mode === "snippet") snippet(id);
}
async function snippet(id) { // 10 s from the middle of the song
  try {
    await new Promise(r => setTimeout(r, 1200));
    const st = await player.getCurrentState(); if (!st || g?.song !== id) return;
    await player.seek(Math.max(0, st.duration / 2 - 5000));
    setTimeout(() => g?.song === id && player.pause(), 10000);
  } catch {}
}
function draw() {
  const left = deck.filter(c => !played().includes(c.id));
  if (!left.length) return err("All cards in this deck were played.");
  return play(left[Math.floor(Math.random() * left.length)].id);
}
async function getInfo(id) {
  const c = deck.find(x => x.id === id);
  if (c) return { ...c, note: "" };
  const t = await api("/tracks/" + id), year = (t.album.release_date || "").slice(0, 4);
  if (!year) throw new Error("Spotify has no release year for this song. Skip it or draw another.");
  return { id, year, artist: t.artists.map(a => a.name).join(", "), title: t.name, note: "Year from Spotify, not verified" };
}
const miss = d => d < 3 ? "m1" : d < 10 ? "m2" : d < 20 ? "m3" : "m4";
async function doReveal() {
  if (!g?.song || busy) return;
  if (g.gap == null && !g.every) return err("Drop the card on your line first.");
  if (g.obj && g.obj.gap == null) return err("The objector must pick a gap first.");
  const ids = [...g.pend.map(p => p.song), g.song];
  busy = true; cap = S.say("pre");
  const roll = document.createElement("div"); roll.className = "rollv";
  roll.innerHTML = `<div class="qcard bb">?</div><div class="bubble"><span class="who2">Johnny Decade</span><span>${esc(cap)}</span></div><span class="bb">Drumroll...</span>`;
  document.body.append(roll); S.fx("drum");
  const wait = new Promise(r => setTimeout(r, S.calm ? 800 : 2400));
  try {
    const infos = await Promise.all(ids.map(getInfo));
    await wait; err("");
    if (g.pend.length) G.revealDouble(g, infos); else if (g.every) G.revealEvery(g, infos[0]); else G.reveal(g, infos[0]);
    placing = false; objAsk = false;
    const t = g.teams[g.cur], r = g.result, won = r.ok || r.stolen != null;
    if (!r.every) { t.streak = r.ok ? (t.streak || 0) + 1 : 0; r.streak = t.streak; } // cosmetic only
    r.say = S.say(r.exact ? "jackpot" : r.every ? "every" : r.stolen != null ? "steal" : !r.ok ? miss(Math.max(...(r.parts || [r]).map(p => p.missBy))) : t.streak >= 3 ? "streak" : "correct");
    if (!r.ok && !r.every && g.forfeits && Math.random() < 1 / 3) r.forfeit = S.say("forfeit");
    save(); roll.remove(); render();
    S.fx(r.exact ? "coin" : won ? "ding" : "wrong");
    if (won) setTimeout(S.confetti, 400);
    else if (!S.calm && !r.parts) setTimeout(() => $("game").querySelector(".rcard.bad")?.remove(), 2600);
    if (r.exact) S.jackpot();
  } catch (e) { err(e.message); }
  finally { roll.remove(); busy = false; }
}

// --- game views ---
const save = () => localStorage.setItem("game", JSON.stringify(g));
const show = (id, v) => $(id).classList.toggle("hidden", !v);
const span = (cs, i) => { const a = cs[i - 1], b = cs[i]; return a && b ? `${a.year}–${b.year}` : a ? `after ${a.year}` : b ? `before ${b.year}` : "anywhere"; };
const at = w => /^\d/.test(w) ? "at " + w : w;
const mid = (cs, i) => { const a = cs[i - 1], b = cs[i]; return a && b ? Math.round((a.year + b.year) / 2) : a ? Math.min(NOW, a.year + 5) : b ? b.year - 5 : 2000; };

const head = () => `<div class="top">${PIN}<div class="chips">${g.teams.map((x, i) =>
  `<span class="chip${i === g.cur ? " on" : ""}" title="${esc(x.name)}" aria-label="${esc(x.name)}: ${plural(x.cards.length, "card")}"><span>${x.sym || ""}</span><span class="bb">${x.cards.length}</span><span>🪙${x.tokens}</span></span>`).join("")}</div></div>`;
const bubble = txt => `<div class="bubble"><span class="who2">Johnny Decade</span><span>${esc(txt)}</span></div>`;
const audioBtn = '<button class="btn grow" data-act="audio">Tap to start audio</button>';

const MODE = { double: ["Double or nothing", "Place two songs. Both right keeps both, any miss loses both."], snippet: ["Snippet", "Only 10 seconds from the middle of the song."],
  gift: ["Gift", "Every team got +1 token."], every: ["Everybody plays", "Pass the phone. Closest year wins the card."] };
const modeB = () => g.mode ? `<div class="mode"><b class="bb">${MODE[g.mode][0]}${g.pend.length ? " · song 2 of 2" : ""}</b><small>${MODE[g.mode][1]}</small></div>` : "";
const nextV = t => `${head()}${modeB()}<div class="nextup"><div class="sweep"></div><span class="muted">Next up</span><span class="bb big">${tn(t)}</span>${t.members ? `<span class="muted">${esc(t.members)}</span>` : ""}</div>
  ${bubble(cap)}
  <button class="giant" data-act="${!deviceId ? "audio" : G.wheelDue(g) ? "spin" : "draw"}"><span class="bb">${!deviceId ? "Tap to start audio" : G.wheelDue(g) ? "Spin the Wheel of Chaos" : "Spin the record"}</span></button>
  <button class="btn link" data-act="newgame">New game</button>`;

const playV = t => `${head()}${modeB()}<div class="air">ON AIR</div>
  <div class="stage">${needsPlay ? "" : '<div class="ring"></div><div class="ring"></div>'}<div class="vinyl"><span class="bb">?</span></div></div>
  ${needsPlay ? '<p class="muted c">The game was reloaded. Play the song again.</p>' : `<div class="eq"><i></i><i></i><i></i><i></i><i></i></div>${bubble(cap)}`}
  <div class="row2">${!deviceId ? audioBtn : `${needsPlay ? '<button class="btn sec" data-act="again">Play again</button>'
    : `<button class="btn sec" id="pp" data-act="pause" aria-label="${paused ? "Resume" : "Pause"}">${paused ? PLAY : PAUSE}</button>`}
    <button class="btn grow" data-act="place">${g.mode === "every" ? "Everybody plays" : "Place it on your line"}</button>`}</div>
  ${t.tokens > 0 ? `<button class="btn link" data-act="skip">Skip song · uses 1 token (you have ${t.tokens})</button>` : ""}`;

// Gap height follows real time: 10 px per year, 52-120 px. Line colour switches at the decade boundary.
const gapH = (a, b) => a && b ? Math.min(120, Math.max(52, (b.year - a.year) * 10)) : 52;
function lineBg(a, b) {
  if (!a || !b) return "repeating-linear-gradient(#3A3550 0 6px,transparent 6px 12px)";
  const d = Math.floor(b.year / 10) * 10;
  return d > a.year ? `linear-gradient(${col(a.year)} 0 ${Math.round((d - a.year) / (b.year - a.year) * 100)}%,${col(b.year)} 0)` : col(a.year);
}
function metro(t) {
  const cs = t.cards;
  const gap = i => { const sel = g.gap === i, os = g.obj?.gap === i;
    return `<div class="mrow" data-g="${i}" style="height:${gapH(cs[i - 1], cs[i])}px"><div class="rail"><i style="background:${lineBg(cs[i - 1], cs[i])}"></i>${sel ? PIN : os ? `<span class="osym">${g.teams[g.obj.team].sym}</span>` : ""}</div>
      <button class="drop${sel || os ? " sel" : ""}" data-gap="${i}">${os ? "Objection" : sel ? (g.obj ? "Their drop" : "Dropping here") : "Drop here"} · ${span(cs, i)}</button></div>`; };
  return gap(0) + cs.map((c, i) => `<div class="mrow"><div class="rail"><i style="background:${col(c.year)}"></i><b style="border-color:${col(c.year)}">${t.sym || ""}</b></div>
    <span class="bb yr" style="color:${col(c.year)}">${c.year}</span><span class="tt">${esc(c.title)} · ${esc(c.artist)}</span></div>` + gap(i + 1)).join("");
}
const placeV = t => {
  const n = typeof g.guess === "number";
  return `<div class="who"><span class="ptop"><span class="muted">${g.obj ? `Objection by ${tn(g.teams[g.obj.team])}! Pick a different gap` : "Drag the card onto your line, or tap a gap"}</span>${g.obj ? "" : '<button class="btn link" data-act="unplace">Back</button>'}</span>
    <span class="bb mid">${tn(t)} · ${plural(t.cards.length, "card")}</span></div>
  <div class="line">${metro(t)}</div>
  <div class="sheet">
    <div class="dragc"><span class="bb">?</span>Hold and drag me onto the line</div>
    ${g.bonus && !g.obj ? `<div class="pick"><span class="grow"><b>Exact year? (bonus)</b><small>Right on = 1 token</small></span>
      <button class="sq" data-act="ydown" aria-label="Year down"${n ? "" : " disabled"}>−</button>
      <span class="bb yr2" style="color:${n ? col(g.guess) : "#6E6884"}">${n ? g.guess : "—"}</span>
      <button class="sq" data-act="yup" aria-label="Year up"${n ? "" : " disabled"}>+</button></div>` : ""}
    <div class="row2">${g.bonus && !g.obj ? `<button class="btn sec" data-act="noguess"${g.gap == null ? " disabled" : ""}>${n ? "No guess" : "Guess year"}</button>` : ""}
      ${g.mode === "double" && !g.pend.length ? `<button class="btn grow" data-act="hold"${g.gap == null ? " disabled" : ""}>Lock it in · song 2</button>`
        : `<button class="btn grow" data-act="reveal"${g.obj && g.obj.gap == null ? " disabled" : ""}>Reveal</button>`}</div>
  </div>`;
};
const objV = () => `${head()}<div class="nextup"><span class="bb big">Objections?</span><span class="muted">First team to tap its symbol may object for 1 token.</span></div>${bubble(cap)}
  <div class="row2 syms">${G.objectors(g).map(i => `<button class="btn" data-act="obj" data-t="${i}" aria-label="${esc(g.teams[i].name)} objects">${g.teams[i].sym}</button>`).join("")}</div>
  <button class="btn sec" data-act="noobj">No objection, reveal</button>`;
const evV = () => { // everybody plays: phone is passed from team to team
  const t = g.teams[g.every.picks.length];
  return ev ? `${head()}<div class="who"><span class="muted">What year is it?</span><span class="bb mid">${tn(t)}</span></div>
    <div class="nextup"><span class="bb big" style="color:${col(g.guess)}">${g.guess}</span><div class="row2">${[["y10d", "−10"], ["ydown", "−"], ["yup", "+"], ["y10u", "+10"]].map(([a, l]) => `<button class="sq" style="width:64px" data-act="${a}">${l}</button>`).join("")}</div></div>
    <button class="btn" data-act="evlock">Lock in ${g.guess}</button>`
    : `${head()}<div class="nextup"><span class="muted">Pass the phone to</span><span class="bb big">${tn(t)}</span><span class="muted">No peeking, everyone else!</span></div>
    <button class="giant" data-act="evgo"><span class="bb">I'm ready</span></button>`;
};

const srow = (c, cls, color) => `<div class="srow ${cls}" style="color:${color}"><div class="srail"><i style="background:${color}"></i><b></b></div>
  <span class="bb">${c.year}</span><span class="tt">${esc(c.title)}</span></div>`;
const CRACK = '<svg class="crack" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path pathLength="1" d="M52 0L46 22L58 40L44 62L56 80L50 100"/></svg>';
const rcard = (p, ok, bad, k = 0) => { const c = col(p.year);
  return `<div class="rcard flip${bad ? " bad" : ""}"${k ? ` style="animation-delay:${k * 1.3}s;animation-fill-mode:both"` : ""}><div class="bar" style="background:${c}"></div><div class="in">
      <span class="bb" style="color:${c}">${p.year}</span><span class="ar">${esc(p.artist)}</span><span class="ti">${esc(p.title)}</span>
      ${p.note ? `<span class="warn">${esc(p.note)}</span>` : ""}</div>${ok ? "" : CRACK}</div>`; };
function resultV(t) {
  const r = g.result, cs = t.cards, ps = r.parts || [r], nt = g.teams[(g.cur + 1) % g.teams.length];
  const nextB = `<button class="btn" data-act="next">${G.hasWon(g) ? "Finish game" : "Next team · " + tn(nt)}</button>`;
  if (r.every) {
    const w = r.winner;
    return `${rcard(r, true, false)}${bubble(r.say)}<div class="banner ${w != null ? "ok" : "bad"}">${w != null ? OK : BAD}<span class="grow"><b>${w != null ? tn(g.teams[w]) + " win the card" : "Tie for closest: nobody gets it"}</b>
      <small>${g.teams.map((x, i) => `${x.sym} ${r.picks[i]}`).join(" · ")}</small></span></div><div class="grow"></div>${nextB}`;
  }
  let rows, banner;
  const tok = r.exact ? "Exact year guessed · +1 token" : typeof r.guess === "number" && !r.parts ? `Your year guess: ${r.guess}` : "";
  const ob = r.obj == null ? "" : `<small>${r.stolen != null ? `${tn(g.teams[r.obj])} steals the card.` : r.ok ? `Objection overruled: ${tn(g.teams[r.obj])} loses the token.` : "Both were wrong: card discarded."}</small>`;
  if (r.ok) {
    rows = cs.map(x => srow(x, ps.some(p => p.id === x.id) ? "new" : "", col(x.year)));
    banner = `<div class="banner ok">${OK}<span class="grow"><b>${r.parts ? "Both right! Two new stations" : "Correct! New station on your line"}${r.streak >= 3 ? " · " + r.streak + " in a row" : ""}</b>${tok ? `<small>${tok}</small>` : ""}${ob}</span></div>`;
  } else {
    rows = cs.map(x => srow(x, "", col(x.year)));
    let sm;
    if (r.parts) sm = "One miss and both cards go.";
    else { let right = 0; while (right < cs.length && !G.okPlace(cs, right, r.year)) right++;
      rows.splice(right, 0, srow(r, "ghost", col(r.year))); sm = `You dropped it ${at(span(cs, r.gap))}. It belonged ${at(span(cs, right))}.`; }
    banner = `<div class="banner bad">${BAD}<span class="grow"><b>${r.stolen != null ? "Objection sustained!" : r.parts ? "Double or nothing: nothing" : "Not this time"}</b><small>${sm}${r.exact ? " Exact year: +1 token." : ""}</small>${ob}</span></div>`;
  }
  const nm = r.named === undefined ? `<div class="named"><span>Did they name it? (title AND artist)</span><button class="btn sec" data-act="named" data-v="1" aria-label="Yes">👍</button><button class="btn sec" data-act="named" data-v="0" aria-label="No">👎</button></div>`
    : r.named ? '<small class="c">Named it! +1 token</small>' : "";
  return `<div class="rcards${r.parts ? " dbl" : ""}">${ps.map((p, k) => rcard(p, r.parts ? p.ok : r.ok, !r.parts && !r.ok, k)).join("")}</div>
    ${bubble(r.say)}${banner}${r.forfeit ? `<div class="forfeit"><b class="bb">Forfeit card!</b><span>${esc(r.forfeit)}</span></div>` : ""}${nm}<div class="srows">${rows.join("")}</div>
    <div class="foot muted"><span>${tn(t)}</span><span>${cs.length} / ${g.win} cards · ${plural(t.tokens, "token")}</span></div>${nextB}`;
}

const awardV = () => { awList ||= G.awards(g); const a = awList[awI], last = awI === awList.length - 1;
  return `<div class="wtop"><span class="muted">Awards ceremony · ${awI + 1} of ${awList.length}</span></div>${bubble(cap)}
    <div class="trophy"><b class="bb">${esc(a.title)}</b>${a.teams.map(i => `<span class="bb tw">${tn(g.teams[i])}</span>`).join("")}<small>${esc(a.detail)}</small></div>
    <button class="btn" data-act="awnext">${last ? "See the route map" : "Next award"}</button>`; };
const storyV = () => `<div class="ptop"><span class="bb mid">Story of the night</span><button class="btn link" data-act="back2">Back</button></div>
  <div class="story">${g.log.map(e => `<a class="srec" href="https://open.spotify.com/track/${esc(e.songId)}" target="_blank" rel="noopener"><span class="bb" style="color:${col(e.year)}">${e.year}</span>
    <span class="tt"><b>${esc(e.title)}</b> – ${esc(e.artist)}</span><span>${e.all && !e.correct ? "–" : g.teams[e.team].sym}</span><span>${e.correct ? "✓" : "✗"}${e.stolenBy != null ? " ⚖" + g.teams[e.stolenBy].sym : ""}</span></a>`).join("")}</div>`;

// End screen: every team's line on one shared year axis; fireworks first, then the lines draw in.
function wonV() {
  const st = G.standings(g), w = st[0];
  const ys = g.teams.flatMap(x => x.cards.map(c => c.year)); if (!ys.length) ys.push(NOW);
  const lo = Math.min(...ys), hi = Math.max(...ys), pos = y => 4 + 92 * (hi > lo ? (y - lo) / (hi - lo) : 0.5);
  let ticks = []; for (let d = Math.ceil(lo / 10) * 10; d <= hi; d += 10) ticks.push(d);
  if (!ticks.length) ticks = [...new Set([lo, hi])];
  const column = (cls, nm, ct, inner, label, i = 0) => `<div class="tcol ${cls}" style="--i:${i}"${label ? ` role="img" aria-label="${label}"` : ""}><span class="nm">${nm}</span><span class="bb ct">${ct}</span><div class="track">${inner}</div></div>`;
  const cols = g.teams.map((x, i) => column(x === w ? "win" : "", tn(x), plural(x.cards.length, "card"),
    `<svg class="tl" viewBox="0 0 4 100" preserveAspectRatio="none" aria-hidden="true">${x.cards.slice(1).map((b, k) => { const a = x.cards[k];
      return `<line x1="2" x2="2" y1="${pos(a.year)}" y2="${pos(b.year)}" stroke="${col(a.year)}" pathLength="1" style="--k:${k}"/>`; }).join("")}</svg>` +
    x.cards.map((c, k) => `<b style="top:${pos(c.year)}%;border-color:${col(c.year)};--k:${k}"></b>`).join(""),
    `${esc(x.name)}: ${x.cards.map(c => c.year).join(", ")}`, i));
  return `<div class="wtop">${PIN}<span class="muted">Winner</span><span class="bb">${tn(w)}</span></div>${bubble(cap)}
    <div class="map">${column("ticks", "", "", ticks.map(d => `<span class="bb" style="top:${pos(d)}%;color:${col(d)}">${d}</span>`).join(""))}${cols.join("")}</div>
    <button class="btn link" data-act="story">Story of the night</button>
    <div class="row2"><button class="btn sec grow" data-act="sameteams">Same teams again</button><button class="btn grow" data-act="newgame">New game</button></div>`;
}

function wheel(k) { // spin overlay: the result is already in the saved state
  const L = G.MODES.map(m => MODE[m][0]), cols = ["#FF6B5B", "#5B9BFF", "#3DDC97", "#FFC233"], w = document.createElement("div"); w.className = "rollv";
  w.innerHTML = `<div class="bubble"><span class="who2">Johnny Decade</span><span>${esc(cap)}</span></div><div class="wheelw"><i class="ptr"></i>
    <div class="wheel" style="background:conic-gradient(${cols.map((c, i) => `${c} ${i * 25}% ${i * 25 + 25}%`).join(",")})">${L.map((n, i) => `<span class="bb" style="transform:rotate(${i * 90 + 45}deg) translateY(-84px)">${n}</span>`).join("")}</div></div><span class="bb res">Round and round...</span>`;
  document.body.append(w); S.fx("drum"); w.offsetWidth;
  w.querySelector(".wheel").style.transform = `rotate(${1800 - k * 90 - 45}deg)`;
  setTimeout(() => { w.querySelector(".res").textContent = L[k] + "!"; S.fx(k === 2 ? "coin" : "ding"); }, S.calm ? 300 : 4200);
  setTimeout(() => { w.remove(); render(); }, S.calm ? 1500 : 5800);
}

function curtain() { // opening night: teams are introduced one by one, then the curtain opens
  const c = document.createElement("div"); c.id = "curtain";
  c.innerHTML = `<i class="cl"></i><i class="cr"></i><div class="cin"><h1 class="bb logo">Year Drop</h1><span class="muted">Tonight's contestants</span>${g.teams.map((t, i) =>
    `<div class="cn" style="animation-delay:${.6 + i * .7}s"><span class="bb">${tn(t)}</span><small>${esc(S.say("intro", t.name))}</small></div>`).join("")}<span class="muted">Tap to skip</span></div>`;
  document.body.append(c);
  const open = () => { c.onclick = null; c.classList.add("open"); setTimeout(() => c.remove(), 1600); };
  const to = setTimeout(open, S.calm ? 2000 : (1.4 + g.teams.length * .7) * 1000);
  c.onclick = () => { clearTimeout(to); open(); };
}

const resumeV = () => `${head()}<div class="nextup"><span class="muted">Unfinished game</span><span class="bb big">${tn(g.teams[g.cur])}</span><span class="muted">is up next</span></div>
  <button class="btn" data-act="resume">Resume game</button>
  <button class="btn sec" data-act="newgame">New game</button>`;

function render() {
  show("setup", !g); show("game", !!g);
  if (!g) return renderSetup();
  if (askResume) return void ($("game").innerHTML = resumeV());
  const t = g.teams[g.cur], el = $("game"), keep = el.querySelector(".line")?.scrollTop;
  if (!cap) cap = g.phase === "won" ? S.say("win", G.standings(g)[0].name) : g.phase === "awards" ? S.say("award") : S.say(g.song ? "playing" : "turn", t.name);
  el.classList.toggle("won", g.phase === "won"); el.classList.toggle("paused", paused);
  el.innerHTML = g.phase === "awards" ? awardV() : g.phase === "story" ? storyV() : g.phase === "won" ? wonV() : g.phase === "result" ? resultV(t) : !g.song ? nextV(t)
    : g.every ? evV() : objAsk ? objV() : placing || g.obj ? placeV(t) : playV(t);
  const line = el.querySelector(".line"); if (line && keep != null) line.scrollTop = keep;
  el.querySelector(".srow.new,.srow.ghost")?.scrollIntoView({ block: "nearest" });
  if (intro) { intro = false; curtain(); }
}
const step = d => { if (typeof g.guess === "number") { g.guess = Math.min(NOW, Math.max(1900, g.guess + d)); save(); render(); } };
const pick = i => {
  if (g.obj) { if (G.objGap(g, i)) { save(); render(); } return; }
  g.gap = i;
  if (g.bonus && g.guess !== false) g.guess = mid(g.teams[g.cur].cards, i); // picker starts mid-gap
  save(); render();
};
const ACT = {
  audio: startAudio, draw, again: () => play(g.song, true), pause: () => player.togglePlay(),
  place: () => { if (g.mode === "every") { g.every = { picks: [] }; g.guess = 1990; ev = false; save(); } else placing = true; render(); }, unplace: () => { placing = false; render(); },
  skip: async () => { if (G.skip(g)) { save(); await draw(); cap = S.say("skip"); render(); } },
  ydown: () => step(-1), yup: () => step(1), y10d: () => step(-10), y10u: () => step(10),
  spin: () => { const k = G.spin(g); cap = S.say("spin"); save(); wheel(k); },
  hold: () => { G.hold(g); placing = false; save(); draw(); },
  obj: b => { if (G.object(g, +b.dataset.t)) { objAsk = false; cap = S.say("obj"); save(); render(); } },
  noobj: () => { objAsk = false; objDone = true; doReveal(); },
  evgo: () => { ev = true; render(); },
  evlock: () => { g.every.picks.push(g.guess); ev = false; g.guess = 1990; save(); if (g.every.picks.length === g.teams.length) doReveal(); else render(); },
  named: b => { G.named(g, b.dataset.v === "1"); save(); render(); if (b.dataset.v === "1") S.fx("ding"); },
  awnext: () => {
    if (++awI >= awList.length) { g.phase = "won"; cap = S.say("win", G.standings(g)[0].name); save(); render(); S.fx("win"); S.fireworks(); return; }
    cap = S.say("award"); render(); S.fx("ding"); setTimeout(S.confetti, 300);
  },
  story: () => { g.phase = "story"; save(); render(); }, back2: () => { g.phase = "won"; save(); render(); },
  noguess: () => { g.guess = typeof g.guess === "number" ? false : mid(g.teams[g.cur].cards, g.gap); save(); render(); },
  reveal: () => {
    if (!objDone && G.objectors(g).length) { objAsk = true; cap = "Any objections? Speak now or forever hold your peace!"; return render(); }
    doReveal();
  },
  next: () => {
    G.next(g);
    if (g.phase === "awards") { awList = null; awI = 0; cap = S.say("award"); save(); render(); S.fx("ding"); setTimeout(S.confetti, 300); return; }
    objDone = false; cap = S.say("turn", g.teams[g.cur].name); save(); render();
  },
  newgame: () => {
    if (g.phase !== "won" && !confirm("Start a new game? The current game will be lost.")) return;
    askResume = false; g = null; localStorage.removeItem("game"); render();
  },
  resume: () => { askResume = false; render(); },
  sameteams: () => startGame(g.teams.map(t => ({ name: t.name, sym: t.sym, members: t.members })), g.win, { bonus: g.bonus, wheel: g.wheel, forfeits: g.forfeits }),
};
$("game").onclick = e => {
  const b = e.target.closest("[data-gap],[data-act]"); if (!b || b.disabled) return;
  if (b.dataset.gap == null) return ACT[b.dataset.act]?.(b);
  if (g?.song) pick(+b.dataset.gap);
};

// Drag the hidden card onto a gap (pointer events; touch-action:none on the card; tap-a-gap still works).
$("game").addEventListener("pointerdown", e => {
  const d = e.target.closest(".dragc"); if (!d || e.button) return;
  e.preventDefault(); d.setPointerCapture(e.pointerId);
  const fly = document.createElement("div"); fly.className = "dragc fly"; fly.innerHTML = '<span class="bb">?</span>Drop me';
  document.body.append(fly);
  let x = e.clientX, y = e.clientY, hot = null;
  const aim = () => { // hit-test at the card (above the finger), open that gap, auto-scroll near the edges
    const cy = y - 70; fly.style.transform = `translate(${x - 105}px,${cy - 30}px) rotate(-4deg)`;
    const line = $("game").querySelector(".line"), r = line?.getBoundingClientRect();
    if (r) { if (cy < r.top + 50) line.scrollTop -= 10; else if (cy > r.bottom - 50) line.scrollTop += 10; }
    const row = document.elementFromPoint(x, cy)?.closest(".mrow[data-g]");
    if (row !== hot) { hot?.classList.remove("hot"); hot = row; hot?.classList.add("hot"); }
  };
  aim();
  const iv = setInterval(aim, 30);
  d.onpointermove = ev => { x = ev.clientX; y = ev.clientY; aim(); };
  const end = ev => {
    clearInterval(iv); fly.remove(); d.onpointermove = d.onpointerup = d.onpointercancel = null;
    if (hot && ev.type === "pointerup" && g?.song) pick(+hot.dataset.g); else hot?.classList.remove("hot");
  };
  d.onpointerup = d.onpointercancel = end;
});

// --- setup ---
function renderSetup() {
  $("teams").innerHTML = setupTeams.map((t, i) => `<div class="box team"><button class="sq sym" data-s="${i}" aria-label="Change symbol">${t.sym}</button>
    <div class="grow"><input data-n="${i}" value="${esc(t.name)}" aria-label="Team name" placeholder="Team name"><input class="mem" data-m="${i}" value="${esc(t.members)}" aria-label="Members" placeholder="Members (optional)"></div><button class="sq" data-d="${i}" aria-label="Random team name">🎲</button>
    ${setupTeams.length > 2 ? `<button class="sq x" data-r="${i}" aria-label="Remove team">${XSVG}</button>` : ""}</div>`).join("");
  $("addteam").textContent = `+ Add team (${setupTeams.length} of 8)`;
  show("addteam", setupTeams.length < 8);
  $("win").textContent = winVal;
  renderTot();
}
const freeSym = () => SYMS.find(s => !setupTeams.some(t => t.sym === s));
$("teams").oninput = e => { const d = e.target.dataset; if (d.n != null) setupTeams[d.n].name = e.target.value; if (d.m != null) setupTeams[d.m].members = e.target.value; };
$("teams").onclick = e => {
  const b = e.target.closest("[data-r],[data-s],[data-d]"); if (!b) return;
  if (b.dataset.d != null) setupTeams[b.dataset.d].name = S.say("pun");
  else if (b.dataset.r != null) setupTeams.splice(b.dataset.r, 1);
  else { const t = setupTeams[b.dataset.s], f = SYMS.slice(SYMS.indexOf(t.sym) + 1).concat(SYMS).find(s => !setupTeams.some(x => x.sym === s)); if (f) t.sym = f; }
  renderSetup();
};
$("addteam").onclick = () => { setupTeams.push({ name: "Team " + (setupTeams.length + 1), sym: freeSym(), members: "" }); renderSetup(); };
$("winm").onclick = () => { winVal = Math.max(3, winVal - 1); renderSetup(); };
$("winp").onclick = () => { winVal = Math.min(30, winVal + 1); renderSetup(); };
function startGame(teams, win, opts) {
  if (teams.some(t => !t.name.trim())) return err("Every team needs a name.");
  const c = lib.current(); deck = c.deck; deckName = c.name;
  if (!deck.length) return err("Pick at least one playlist.");
  err("");
  const r = G.newGame(teams.map(t => ({ ...t, name: t.name.trim() })), win, opts, deckName, deck, []); // new game = fresh played list
  localStorage.setItem(playedKey(), JSON.stringify(r.dealt));
  try { localStorage.setItem("gamedeck", JSON.stringify(deck)); } catch {}
  g = r.state; needsPlay = false; placing = false; intro = true; cap = S.say("turn", g.teams[0].name); save(); render();
}
$("start").onclick = () => startGame(setupTeams, winVal, { bonus: $("bonus").checked, wheel: $("wheel").checked, forfeits: $("forfeits").checked });
$("err").onclick = () => err("");
$("mute").onclick = () => { $("mute").innerHTML = SND(!S.toggleMute()); };
$("mute").innerHTML = SND(!S.muted);

// --- boot ---
// A saved game resumes only if it still has the shape this version needs; otherwise it is dropped silently.
const fits = s => Array.isArray(s?.teams) && s.teams.length > 1 && s.teams[s.cur] && ["turn", "result", "awards", "story", "won"].includes(s.phase) && typeof s.win === "number"
  && Array.isArray(s.log) && Array.isArray(s.pend) && typeof s.turn === "number" && s.teams.every(t => typeof t.name === "string" && Array.isArray(t.cards) && typeof t.tokens === "number") && (s.phase !== "result" || s.result);
(async () => {
  const q = new URLSearchParams(location.search);
  try {
    if (q.get("error")) throw new Error("Spotify: " + q.get("error"));
    if (q.get("code")) {
      await tokenReq({ grant_type: "authorization_code", code: q.get("code"), redirect_uri: REDIRECT, code_verifier: sessionStorage.getItem("verifier") });
      history.replaceState(null, "", REDIRECT);
    }
  } catch (e) { err(e.message); history.replaceState(null, "", REDIRECT); }
  $("login").onclick = login;
  if (!localStorage.getItem("token")) return;
  show("loginv", false);
  lib = await setupLibrary($("lib"), $("file"), renderTot);
  setupImport(api, lib.add);
  try { // resume: the saved game's own deck copy wins over the picker
    const s = JSON.parse(localStorage.getItem("game")), d = JSON.parse(localStorage.getItem("gamedeck"));
    if (fits(s) && Array.isArray(d) && d.length) { g = s; deckName = g.deckName; deck = d; needsPlay = !!g.song; askResume = g.phase !== "won"; }
    else localStorage.removeItem("game");
  } catch { g = null; localStorage.removeItem("game"); }
  render();
  keepAwake(); initPlayer();
})();
