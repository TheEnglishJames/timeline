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

// --- deck / played ---
let deck = [], deckName = "", g = null, needsPlay = false;
let setupTeams = [{ name: "Team 1", members: "" }, { name: "Team 2", members: "" }];
const playedKey = () => "played:" + deckName;
const played = () => JSON.parse(localStorage.getItem(playedKey()) || "[]");

// --- player ---
let player, deviceId, ready;
const hideMeta = () => { if ("mediaSession" in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: "Timeline", artist: "?" }); };
function initPlayer() {
  ready = new Promise(res => {
    const make = () => {
      player = new Spotify.Player({ name: "Timeline", getOAuthToken: async cb => cb(await getToken()), volume: 0.8 });
      player.addListener("ready", ({ device_id }) => { deviceId = device_id; res(); });
      player.addListener("player_state_changed", s => { hideMeta(); if (s) $("pause").textContent = s.paused ? "Resume" : "Pause"; });
      player.addListener("account_error", () => err("Premium account required."));
      player.addListener("authentication_error", e => err("Auth error: " + e.message));
      player.addListener("initialization_error", e => err("Init error: " + e.message));
      player.addListener("playback_error", e => err("Playback error: " + e.message));
    };
    window.Spotify ? make() : (window.onSpotifyWebPlaybackSDKReady = make);
  });
}
$("audio").onclick = async () => {
  try { player.activateElement(); if (!await player.connect()) err("Could not connect player."); await ready; $("audio").classList.add("hidden"); }
  catch (e) { err(e.message); }
};

function parseId(t) {
  const m = /open\.spotify\.com\/(?:intl-[a-z]+\/)?track\/([A-Za-z0-9]{22})/.exec(t) || /spotify:track:([A-Za-z0-9]{22})/.exec(t);
  return m && m[1];
}
async function play(id, replay) {
  err(""); $("info").innerHTML = ""; $("warn").textContent = "";
  if (!deviceId) return err("Tap 'Tap to start audio' first.");
  if (!replay && played().includes(id) && !confirm("Already played in this deck. Play anyway?")) return;
  $("warn").textContent = !replay && played().includes(id) ? "Warning: already played" : "";
  try {
    await api("/me/player/play?device_id=" + deviceId, { method: "PUT", body: JSON.stringify({ uris: ["spotify:track:" + id] }) });
  } catch (e) { return err(e.message); }
  hideMeta(); needsPlay = false; g.song = id; g.gap = null; save();
  const p = played(); if (!p.includes(id)) { p.push(id); localStorage.setItem(playedKey(), JSON.stringify(p)); }
  render();
}
function draw() {
  const left = deck.filter(c => !played().includes(c.id));
  if (!left.length) return err("All cards in this deck were played.");
  play(left[Math.floor(Math.random() * left.length)].id);
}
$("draw").onclick = draw;
$("pause").onclick = () => player.togglePlay();
$("reveal").onclick = async () => {
  if (!g?.song) return;
  if (g.gap == null) return err("Tap a gap in the timeline first.");
  const id = g.song, c = deck.find(x => x.id === id);
  try {
    let info = c && { ...c, note: "" };
    if (!info) { const t = await api("/tracks/" + id); info = { id, year: t.album.release_date.slice(0, 4), artist: t.artists.map(a => a.name).join(", "), title: t.name, note: "not verified" }; }
    err(""); G.reveal(g, info); save(); render();
  } catch (e) { err(e.message); }
};
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch]));

// --- game ---
const save = () => localStorage.setItem("game", JSON.stringify(g));
const show = (id, v) => $(id).classList.toggle("hidden", !v);
function render() {
  show("setup", !g); show("game", !!g);
  if (!g) return renderSetup();
  const t = g.teams[g.cur], turn = g.phase === "turn", res = g.phase === "result", won = g.phase === "won";
  $("scores").innerHTML = g.teams.map((x, i) => `<span class="${i === g.cur ? "on" : ""}">${esc(x.name)}: ${x.cards.length}${g.bonus ? " · " + x.tokens + " tok" : ""}</span>`).join("");
  $("cur").textContent = won ? "\u{1F3C6} " + G.standings(g)[0].name + " wins!" : t.name;
  $("tl").innerHTML = won ? G.standings(g).map(x => `<div class="card">${esc(x.name)}: ${x.cards.length} cards</div>`).join("") : tlHtml(t, turn && g.song);
  show("scan", turn && !g.song); show("draw", turn && !g.song);
  show("again", turn && !!g.song && needsPlay);
  show("pause", turn && !!g.song && !needsPlay); show("reveal", turn && !!g.song);
  show("skip", turn && !!g.song && g.bonus && t.tokens > 0);
  show("bon", res && g.bonus); show("next", res);
  $("ba").classList.toggle("on", !!g.result?.a); $("bt").classList.toggle("on", !!g.result?.t);
  $("info").innerHTML = res ? `<div id="year" class="${g.result.ok ? "good" : "bad"}">${g.result.ok ? "\u2713" : "\u2717"} ${g.result.year}</div><div>${esc(g.result.artist)}</div><div>${esc(g.result.title)}</div><div id="warn">${esc(g.result.note)}</div>` : "";
  $("next").textContent = res && G.hasWon(g) ? "Finish game" : "Next team";
}
function tlHtml(t, gaps) {
  const gap = i => gaps ? `<button class="gap${g.gap === i ? " sel" : ""}" data-gap="${i}">${g.gap === i ? "\u2714 Placed here" : "Place here"}</button>` : "";
  return gap(0) + t.cards.map((c, i) => `<div class="card"><b>${c.year}</b> · ${esc(c.title)}</div>` + gap(i + 1)).join("");
}
$("tl").onclick = e => { const b = e.target.closest("[data-gap]"); if (b && g?.song) { g.gap = +b.dataset.gap; save(); render(); } };
$("again").onclick = () => play(g.song, true);
$("skip").onclick = () => { if (G.skip(g)) { save(); render(); draw(); } };
$("ba").onclick = () => { G.setBonus(g, !g.result.a, g.result.t); save(); render(); };
$("bt").onclick = () => { G.setBonus(g, g.result.a, !g.result.t); save(); render(); };
$("next").onclick = () => { G.next(g); save(); render(); };
$("newgame").onclick = () => {
  if (!confirm("Start a new game? The current game will be lost.")) return;
  g = null; localStorage.removeItem("game"); render();
};
function renderSetup() {
  $("teams").innerHTML = setupTeams.map((t, i) => `<div class="team"><input data-n="${i}" value="${esc(t.name)}" placeholder="Team name"><input data-m="${i}" value="${esc(t.members)}" placeholder="Members (optional)">${setupTeams.length > 2 ? `<button class="sec" data-r="${i}">Remove</button>` : ""}</div>`).join("");
  show("addteam", setupTeams.length < 8);
}
$("teams").oninput = e => { const d = e.target.dataset; if (d.n != null) setupTeams[d.n].name = e.target.value; if (d.m != null) setupTeams[d.m].members = e.target.value; };
$("teams").onclick = e => { const r = e.target.dataset.r; if (r != null) { setupTeams.splice(r, 1); renderSetup(); } };
$("addteam").onclick = () => { setupTeams.push({ name: "Team " + (setupTeams.length + 1), members: "" }); renderSetup(); };
$("start").onclick = () => {
  const win = +$("win").value;
  if (!(win >= 3 && win <= 30)) return err("Cards to win must be 3-30.");
  if (setupTeams.some(t => !t.name.trim())) return err("Every team needs a name.");
  if (!deck.length) return err("Deck is empty.");
  err("");
  const r = G.newGame(setupTeams.map(t => ({ name: t.name.trim(), members: t.members })), win, $("bonus").checked, deckName, deck, played());
  const p = played(); r.dealt.forEach(id => p.includes(id) || p.push(id));
  localStorage.setItem(playedKey(), JSON.stringify(p));
  try { localStorage.setItem("gamedeck", JSON.stringify(deck)); } catch {}
  g = r.state; needsPlay = false; save(); render();
};

// --- scan ---
let stream, scanning = false;
async function scan() {
  const v = $("video");
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }); }
  catch (e) { return err("Camera unavailable: " + e.message); }
  v.srcObject = stream; v.classList.remove("hidden"); await v.play(); scanning = true;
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
function stopScan() { scanning = false; stream?.getTracks().forEach(t => t.stop()); $("video").classList.add("hidden"); }
$("scan").onclick = () => scanning ? stopScan() : scan();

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
  $("login").classList.add("hidden"); $("main").classList.remove("hidden");
  await setupDeckPicker($("deck"), $("file"), (n, d) => { deckName = n; deck = d; });
  try { // resume: the saved game's own deck copy wins over the picker
    g = JSON.parse(localStorage.getItem("game"));
    if (g) { deckName = g.deckName; deck = JSON.parse(localStorage.getItem("gamedeck")) || deck; needsPlay = !!g.song; }
  } catch { g = null; }
  render();
  keepAwake(); initPlayer();
})();
