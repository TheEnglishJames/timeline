import { CLIENT_ID } from "./config.js";
import { setupDeckPicker, keepAwake } from "./common.js";
import * as G from "./game.js";
const $ = id => document.getElementById(id);
// Spotify needs an exact match: always send the folder URL, never ".../index.html".
const REDIRECT = location.origin + location.pathname.replace(/index\.html$/, "");
const SCOPE = "streaming user-read-email user-read-private user-modify-playback-state user-read-playback-state";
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
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));
const tn = t => `${t.sym || ""} ${esc(t.name)}`.trim();
const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
const NOW = new Date().getFullYear();

// --- deck / played ---
let deck = [], deckName = "", g = null, needsPlay = false;
let setupTeams = [{ name: "Team 1", sym: "●", members: "" }, { name: "Team 2", sym: "▲", members: "" }], winVal = 10;
let warn = "", placing = false, paused = false;
const playedKey = () => "played:" + deckName;
const played = () => JSON.parse(localStorage.getItem(playedKey()) || "[]");

// --- player ---
let player, deviceId, ready;
const hideMeta = () => { if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: "Year Drop", artist: "?" }); };
function initPlayer() {
  ready = new Promise(res => {
    const make = () => {
      player = new Spotify.Player({ name: "Year Drop", getOAuthToken: async cb => cb(await getToken()), volume: 0.8 });
      player.addListener("ready", ({ device_id }) => { deviceId = device_id; res(); });
      player.addListener("player_state_changed", s => {
        hideMeta(); if (!s) return;
        paused = s.paused;
        const pp = document.getElementById("pp"); // patch in place: a full render would replay animations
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

function parseId(t) {
  const m = /open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]{22})/.exec(t) || /spotify:track:([A-Za-z0-9]{22})/.exec(t);
  return m && m[1];
}
async function play(id, replay) {
  err("");
  if (!deviceId) return err("Tap 'Tap to start audio' first.");
  const was = played().includes(id);
  if (!replay && was && !confirm("Already played in this deck. Play anyway?")) return;
  try {
    await api("/me/player/play?device_id=" + deviceId, { method: "PUT", body: JSON.stringify({ uris: ["spotify:track:" + id] }) });
  } catch (e) { return err(e.message); }
  hideMeta(); needsPlay = false;
  if (!replay) { warn = was ? "Already played in this deck" : ""; g.song = id; g.gap = null; g.guess = null; placing = false; }
  save();
  const p = played(); if (!p.includes(id)) { p.push(id); localStorage.setItem(playedKey(), JSON.stringify(p)); }
  render();
}
function draw() {
  const left = deck.filter(c => !played().includes(c.id));
  if (!left.length) return err("All cards in this deck were played.");
  play(left[Math.floor(Math.random() * left.length)].id);
}
async function doReveal() {
  if (!g?.song) return;
  if (g.gap == null) return err("Tap a gap on your line first.");
  const id = g.song, c = deck.find(x => x.id === id);
  try {
    let info = c && { ...c, note: "" };
    if (!info) {
      const t = await api("/tracks/" + id), year = (t.album.release_date || "").slice(0, 4);
      if (!year) return err("Spotify has no release year for this song. Skip it or draw another.");
      info = { id, year, artist: t.artists.map(a => a.name).join(", "), title: t.name, note: "Year from Spotify, not verified" };
    }
    err(""); G.reveal(g, info); placing = false; save(); render();
  } catch (e) { err(e.message); }
}

// --- game views ---
const save = () => localStorage.setItem("game", JSON.stringify(g));
const show = (id, v) => $(id).classList.toggle("hidden", !v);
const span = (cs, i) => { const a = cs[i - 1], b = cs[i]; return a && b ? `${a.year}–${b.year}` : a ? `after ${a.year}` : b ? `before ${b.year}` : "anywhere"; };
const at = w => /^\d/.test(w) ? "at " + w : w;
const mid = (cs, i) => { const a = cs[i - 1], b = cs[i]; return a && b ? Math.round((a.year + b.year) / 2) : a ? Math.min(NOW, a.year + 5) : b ? b.year - 5 : 2000; };

const head = () => `<div class="top">${PIN}<div class="chips">${g.teams.map((x, i) =>
  `<span class="chip${i === g.cur ? " on" : ""}" title="${esc(x.name)}" aria-label="${esc(x.name)}: ${plural(x.cards.length, "card")}"><span>${x.sym || ""}</span><span class="bb">${x.cards.length}</span>${g.bonus && x.tokens ? `<span>· ${x.tokens}</span>` : ""}</span>`).join("")}</div></div>`;
const who = (label, t) => `<div class="who"><span class="muted">${label}</span><span class="bb">${tn(t)}</span></div>`;
const vinyl = rings => `<div class="stage">${rings ? '<div class="ring"></div><div class="ring"></div>' : ""}<div class="vinyl"><span class="bb">?</span></div></div>`;
const audioBtn = '<button class="btn grow" data-act="audio">Tap to start audio</button>';

const idleV = t => `${head()}${who("Your turn", t)}${vinyl(false)}
  <p class="muted c">${deviceId ? "Scan a card from the deck phone, or draw a random one." : "Start audio on this phone first."}</p>
  <div class="row2">${deviceId ? '<button class="btn sec" data-act="draw">Draw</button><button class="btn grow" data-act="scan">Scan card</button>' : audioBtn}</div>
  <button class="btn link" data-act="newgame">New game</button>`;

const playV = t => `${head()}${who("Your turn", t)}${vinyl(!needsPlay)}
  ${warn ? `<p class="warn c">${esc(warn)}</p>` : ""}
  <p class="muted c">${needsPlay ? "The game was reloaded. Play the song again." : "Song is playing. Title, artist and year stay hidden, also on the lock screen."}</p>
  <div class="row2">${!deviceId ? audioBtn : `${needsPlay ? '<button class="btn sec" data-act="again">Play again</button>'
    : `<button class="btn sec" id="pp" data-act="pause" aria-label="${paused ? "Resume" : "Pause"}">${paused ? PLAY : PAUSE}</button>`}
    <button class="btn grow" data-act="place">Place it on your line</button>`}</div>
  ${g.bonus && t.tokens > 0 ? `<button class="btn link" data-act="skip">Skip song · uses 1 token (you have ${t.tokens})</button>` : ""}`;

// Gap height follows real time: 10 px per year, 52-120 px. Line colour switches at the decade boundary.
const gapH = (a, b) => a && b ? Math.min(120, Math.max(52, (b.year - a.year) * 10)) : 52;
function lineBg(a, b) {
  if (!a || !b) return "repeating-linear-gradient(#3A3550 0 6px,transparent 6px 12px)";
  const d = Math.floor(b.year / 10) * 10;
  return d > a.year ? `linear-gradient(${col(a.year)} 0 ${Math.round((d - a.year) / (b.year - a.year) * 100)}%,${col(b.year)} 0)` : col(a.year);
}
function metro(t) {
  const cs = t.cards;
  const gap = i => { const sel = g.gap === i;
    return `<div class="mrow" style="height:${gapH(cs[i - 1], cs[i])}px"><div class="rail"><i style="background:${lineBg(cs[i - 1], cs[i])}"></i>${sel ? PIN : ""}</div>
      <button class="drop${sel ? " sel" : ""}" data-gap="${i}">${sel ? "Dropping here" : "Drop here"} · ${span(cs, i)}</button></div>`; };
  return gap(0) + cs.map((c, i) => `<div class="mrow"><div class="rail"><i style="background:${col(c.year)}"></i><b style="border-color:${col(c.year)}">${t.sym || ""}</b></div>
    <span class="bb yr" style="color:${col(c.year)}">${c.year}</span><span class="tt">${esc(c.title)} · ${esc(c.artist)}</span></div>` + gap(i + 1)).join("");
}
const placeV = t => {
  const n = typeof g.guess === "number";
  return `<div class="who"><span class="ptop"><span class="muted">Tap where the song belongs</span><button class="btn link" data-act="unplace">Back</button></span>
    <span class="bb mid">${tn(t)} · ${plural(t.cards.length, "card")}</span></div>
  <div class="line">${metro(t)}</div>
  <div class="sheet">
    ${g.bonus ? `<div class="pick"><span class="grow"><b>Exact year? (bonus)</b><small>Right on = 1 token</small></span>
      <button class="sq" data-act="ydown" aria-label="Year down"${n ? "" : " disabled"}>−</button>
      <span class="bb yr2" style="color:${n ? col(g.guess) : "#6E6884"}">${n ? g.guess : "—"}</span>
      <button class="sq" data-act="yup" aria-label="Year up"${n ? "" : " disabled"}>+</button></div>` : ""}
    <div class="row2">${g.bonus ? `<button class="btn sec" data-act="noguess"${g.gap == null ? " disabled" : ""}>${n ? "No guess" : "Guess year"}</button>` : ""}
      <button class="btn grow" data-act="reveal">Reveal</button></div>
  </div>`;
};

const srow = (c, cls, color) => `<div class="srow ${cls}" style="color:${color}"><div class="srail"><i style="background:${color}"></i><b></b></div>
  <span class="bb">${c.year}</span><span class="tt">${esc(c.title)}</span></div>`;
function resultV(t) {
  const r = g.result, cs = t.cards, c = col(r.year);
  let rows, banner;
  const tok = r.exact ? `Exact year ${r.year} guessed · +1 token` : typeof r.guess === "number" ? `Your year guess: ${r.guess}` : "";
  if (r.ok) {
    rows = cs.map((x, i) => srow(x, i === r.gap ? "new" : "", col(x.year)));
    banner = `<div class="banner ok">${OK}<span class="grow"><b>Correct! New station on your line</b>${tok ? `<small>${tok}</small>` : ""}</span></div>`;
  } else {
    let right = 0; while (right < cs.length && !G.okPlace(cs, right, r.year)) right++;
    rows = cs.map((x) => srow(x, "", col(x.year)));
    rows.splice(right, 0, srow(r, "ghost", c));
    banner = `<div class="banner bad">${BAD}<span class="grow"><b>Not this time</b><small>You dropped it ${at(span(cs, r.gap))}. It belonged ${at(span(cs, right))}.${r.exact ? " Exact year: +1 token." : ""}</small></span></div>`;
  }
  const nt = g.teams[(g.cur + 1) % g.teams.length];
  return `<div class="rcard flip"><div class="bar" style="background:${c}"></div><div class="in">
      <span class="bb" style="color:${c}">${r.year}</span><span class="ar">${esc(r.artist)}</span><span class="ti">${esc(r.title)}</span>
      ${r.note ? `<span class="warn">${esc(r.note)}</span>` : ""}</div></div>
    ${banner}<div class="srows">${rows.join("")}</div>
    <div class="foot muted"><span>${tn(t)}</span><span>${cs.length} / ${g.win} cards${g.bonus ? " · " + plural(t.tokens, "token") : ""}</span></div>
    <button class="btn" data-act="next">${G.hasWon(g) ? "Finish game" : "Next team · " + tn(nt)}</button>`;
}

// End screen: every team's line on one shared year axis.
function wonV() {
  const st = G.standings(g), w = st[0];
  const ys = g.teams.flatMap(x => x.cards.map(c => c.year)); if (!ys.length) ys.push(NOW);
  const lo = Math.min(...ys), hi = Math.max(...ys), pos = y => 4 + 92 * (hi > lo ? (y - lo) / (hi - lo) : 0.5);
  let ticks = []; for (let d = Math.ceil(lo / 10) * 10; d <= hi; d += 10) ticks.push(d);
  if (!ticks.length) ticks = [...new Set([lo, hi])];
  const column = (cls, nm, ct, inner, label) => `<div class="tcol ${cls}"${label ? ` role="img" aria-label="${label}"` : ""}><span class="nm">${nm}</span><span class="bb ct">${ct}</span><div class="track">${inner}</div></div>`;
  const cols = g.teams.map(x => column(x === w ? "win" : "", tn(x), plural(x.cards.length, "card"),
    x.cards.slice(1).map((b, i) => { const a = x.cards[i]; return `<i style="top:${pos(a.year)}%;height:${pos(b.year) - pos(a.year)}%;background:${col(a.year)}"></i>`; }).join("") +
    x.cards.map(c => `<b style="top:${pos(c.year)}%;border-color:${col(c.year)}"></b>`).join(""),
    `${esc(x.name)}: ${x.cards.map(c => c.year).join(", ")}`));
  return `<div class="wtop">${PIN}<span class="muted">Winner</span><span class="bb">${tn(w)}</span></div>
    <div class="map">${column("ticks", "", "", ticks.map(d => `<span class="bb" style="top:${pos(d)}%;color:${col(d)}">${d}</span>`).join(""))}${cols.join("")}</div>
    <div class="row2"><button class="btn sec grow" data-act="sameteams">Same teams again</button><button class="btn grow" data-act="newgame">New game</button></div>`;
}

function render() {
  show("setup", !g); show("game", !!g);
  if (!g) return renderSetup();
  const t = g.teams[g.cur], el = $("game"), keep = el.querySelector(".line")?.scrollTop;
  el.innerHTML = g.phase === "won" ? wonV() : g.phase === "result" ? resultV(t) : !g.song ? idleV(t) : placing ? placeV(t) : playV(t);
  const line = el.querySelector(".line"); if (line && keep != null) line.scrollTop = keep;
  el.querySelector(".srow.new,.srow.ghost")?.scrollIntoView({ block: "nearest" });
}
const step = d => { if (typeof g.guess === "number") { g.guess = Math.min(NOW, Math.max(1900, g.guess + d)); save(); render(); } };
const ACT = {
  audio: startAudio, scan, draw, again: () => play(g.song, true), pause: () => player.togglePlay(),
  place: () => { placing = true; render(); }, unplace: () => { placing = false; render(); },
  skip: () => { if (G.skip(g)) { warn = ""; save(); render(); draw(); } },
  ydown: () => step(-1), yup: () => step(1),
  noguess: () => { g.guess = typeof g.guess === "number" ? false : mid(g.teams[g.cur].cards, g.gap); save(); render(); },
  reveal: doReveal,
  next: () => { G.next(g); warn = ""; save(); render(); },
  newgame: () => {
    if (g.phase !== "won" && !confirm("Start a new game? The current game will be lost.")) return;
    g = null; localStorage.removeItem("game"); render();
  },
  sameteams: () => startGame(g.teams.map(t => ({ name: t.name, sym: t.sym, members: t.members })), g.win, g.bonus),
};
$("game").onclick = e => {
  const b = e.target.closest("[data-gap],[data-act]"); if (!b || b.disabled) return;
  if (b.dataset.gap == null) return ACT[b.dataset.act]?.();
  if (!g?.song) return;
  g.gap = +b.dataset.gap;
  if (g.bonus && g.guess !== false) g.guess = mid(g.teams[g.cur].cards, g.gap); // picker starts mid-gap
  save(); render();
};

// --- setup ---
function renderSetup() {
  $("teams").innerHTML = setupTeams.map((t, i) => `<div class="box team"><button class="sq sym" data-s="${i}" aria-label="Change symbol">${t.sym}</button>
    <div class="grow"><input data-n="${i}" value="${esc(t.name)}" aria-label="Team name" placeholder="Team name"><input class="mem" data-m="${i}" value="${esc(t.members)}" aria-label="Members" placeholder="Members (optional)"></div>
    ${setupTeams.length > 2 ? `<button class="sq x" data-r="${i}" aria-label="Remove team">${XSVG}</button>` : ""}</div>`).join("");
  $("addteam").textContent = `+ Add team (${setupTeams.length} of 8)`;
  show("addteam", setupTeams.length < 8);
  $("win").textContent = winVal;
}
const freeSym = () => SYMS.find(s => !setupTeams.some(t => t.sym === s));
$("teams").oninput = e => { const d = e.target.dataset; if (d.n != null) setupTeams[d.n].name = e.target.value; if (d.m != null) setupTeams[d.m].members = e.target.value; };
$("teams").onclick = e => {
  const b = e.target.closest("[data-r],[data-s]"); if (!b) return;
  if (b.dataset.r != null) setupTeams.splice(b.dataset.r, 1);
  else { const t = setupTeams[b.dataset.s], f = SYMS.slice(SYMS.indexOf(t.sym) + 1).concat(SYMS).find(s => !setupTeams.some(x => x.sym === s)); if (f) t.sym = f; }
  renderSetup();
};
$("addteam").onclick = () => { setupTeams.push({ name: "Team " + (setupTeams.length + 1), sym: freeSym(), members: "" }); renderSetup(); };
$("winm").onclick = () => { winVal = Math.max(3, winVal - 1); renderSetup(); };
$("winp").onclick = () => { winVal = Math.min(30, winVal + 1); renderSetup(); };
function startGame(teams, win, bonus) {
  if (teams.some(t => !t.name.trim())) return err("Every team needs a name.");
  if (!deck.length) return err("Deck is empty.");
  err("");
  const r = G.newGame(teams.map(t => ({ ...t, name: t.name.trim() })), win, bonus, deckName, deck, played());
  const p = played(); r.dealt.forEach(id => p.includes(id) || p.push(id));
  localStorage.setItem(playedKey(), JSON.stringify(p));
  try { localStorage.setItem("gamedeck", JSON.stringify(deck)); } catch {}
  g = r.state; needsPlay = false; placing = false; warn = ""; save(); render();
}
$("start").onclick = () => startGame(setupTeams, winVal, $("bonus").checked);

// --- scan ---
let stream, scanning = false;
async function scan() {
  const v = $("video");
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); }
  catch (e) { return err("Camera unavailable: " + e.message); }
  v.srcObject = stream; show("scanv", true); await v.play(); scanning = true;
  let det = null;
  if ("BarcodeDetector" in window) {
    try { if ((await BarcodeDetector.getSupportedFormats()).includes("qr_code")) det = new BarcodeDetector({ formats: ["qr_code"] }); } catch {}
  }
  const cv = document.createElement("canvas"), cx = cv.getContext("2d", { willReadFrequently: true });
  while (scanning) {
    await new Promise(r => setTimeout(r, 200));
    if (!v.videoWidth) continue;
    let text = null;
    if (det) { try { text = (await det.detect(v))[0]?.rawValue; } catch {} }
    else {
      cv.width = v.videoWidth; cv.height = v.videoHeight; cx.drawImage(v, 0, 0);
      text = jsQR(cx.getImageData(0, 0, cv.width, cv.height).data, cv.width, cv.height)?.data;
    }
    const id = text && parseId(text);
    if (id) { stopScan(); play(id); }
  }
}
function stopScan() { scanning = false; stream?.getTracks().forEach(t => t.stop()); show("scanv", false); }
$("stopscan").onclick = stopScan;
$("err").onclick = () => err("");

// --- boot ---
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
  await setupDeckPicker($("deck"), $("file"), (n, d) => { deckName = n; deck = d; });
  try { // resume: the saved game's own deck copy wins over the picker
    g = JSON.parse(localStorage.getItem("game"));
    if (g) { deckName = g.deckName; deck = JSON.parse(localStorage.getItem("gamedeck")) || deck; needsPlay = !!g.song; }
  } catch { g = null; }
  render();
  keepAwake(); initPlayer();
})();
