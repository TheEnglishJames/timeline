// Pure game logic. State is plain JSON so it can be persisted as-is.
export const okPlace = (cards, gap, year) => {
  const p = cards[gap - 1], n = cards[gap];
  return (!p || p.year <= year) && (!n || year <= n.year);
};
const card = c => ({ id: c.id, year: +c.year, artist: c.artist, title: c.title });

const TOK = 5;
const give = (t, n = 1) => { t.tokens = Math.min(TOK, t.tokens + n); };
// Years between the song and the nearest edge of the chosen gap (0 = placed right).
export const missBy = (cards, gap, year) => { const p = cards[gap - 1], n = cards[gap]; return p && year < p.year ? p.year - year : n && year > n.year ? year - n.year : 0; };
const put = (t, c) => { let i = 0; while (i < t.cards.length && t.cards[i].year <= c.year) i++; t.cards.splice(i, 0, card(c)); };

// Returns { state, dealt } where dealt = ids given as starting cards. o = { bonus, wheel, forfeits }.
export function newGame(teams, win, o, deckName, deck, playedIds, rnd = Math.random) {
  const left = deck.filter(c => !playedIds.includes(c.id)), dealt = [];
  const ts = teams.map(t => {
    const cards = [];
    if (left.length) { const c = left.splice(Math.floor(rnd() * left.length), 1)[0]; cards.push(card(c)); dealt.push(c.id); }
    return { name: t.name, sym: t.sym || "", members: t.members || "", cards, tokens: 1 };
  });
  return { state: { deckName, win, bonus: !!o.bonus, wheel: !!o.wheel, forfeits: !!o.forfeits, teams: ts, cur: 0, turn: 0, mode: null, pend: [], obj: null, every: null, log: [],
    song: null, gap: null, guess: null, phase: "turn", result: null }, dealt };
}
const clear = s => { s.song = null; s.gap = null; s.guess = null; s.obj = null; s.every = null; s.pend = []; };
// guess: exact-year bonus pick (number), false = "no guess", null = not set.
const judge = (s, cards, gap, guess, info) => {
  const year = +info.year;
  return { id: info.id, ok: okPlace(cards, gap, year), exact: !!s.bonus && guess === year, gap, guess, year, artist: info.artist, title: info.title, note: info.note || "", missBy: missBy(cards, gap, year) };
};
const log = (s, team, p, ok, extra = {}) => s.log.push({ team, songId: p.id, title: p.title, artist: p.artist, year: p.year, correct: ok, missBy: p.missBy, exact: p.exact, stolenBy: null, named: false, ...extra });
export const reveal = (s, info) => {
  const t = s.teams[s.cur], p = judge(s, t.cards, s.gap, s.guess, info), o = s.obj;
  const stolen = !p.ok && o?.gap != null && okPlace(t.cards, o.gap, p.year) ? o.team : null;
  if (p.ok) t.cards.splice(s.gap, 0, card(info));
  if (stolen != null) put(s.teams[stolen], info);
  if (p.exact) give(t);
  log(s, s.cur, p, p.ok, { stolenBy: stolen });
  s.result = { ...p, obj: o ? o.team : null, stolen };
  clear(s); s.phase = "result";
  return p.ok;
};
// Double or nothing: s.pend holds the first song's { song, gap, guess }; both must be right.
export const hold = s => { s.pend.push({ song: s.song, gap: s.gap, guess: s.guess }); s.song = null; s.gap = null; s.guess = null; };
export function revealDouble(s, infos) {
  const t = s.teams[s.cur], ps = [...s.pend, { gap: s.gap, guess: s.guess }].map((q, k) => judge(s, t.cards, q.gap, q.guess, infos[k])), ok = ps.every(p => p.ok);
  ps.forEach(p => { if (ok) put(t, p); if (p.exact) give(t); log(s, s.cur, p, ok); });
  s.result = { ...ps[ps.length - 1], ok, exact: ps.some(p => p.exact), parts: ps, obj: null, stolen: null };
  clear(s); s.phase = "result";
  return ok;
}
// Everybody plays: picks[i] = team i's year guess. Closest wins the card; a tie for closest = nobody.
export function revealEvery(s, info) {
  const year = +info.year, d = s.every.picks.map(y => Math.abs(y - year)), m = Math.min(...d), w = d.indexOf(m), win = d.lastIndexOf(m) === w ? w : null;
  if (win != null) put(s.teams[win], info);
  s.log.push({ team: win ?? s.cur, songId: info.id, title: info.title, artist: info.artist, year, correct: win != null, missBy: 0, exact: win != null && d[win] === 0, stolenBy: null, named: false, all: true });
  s.result = { every: true, ok: win != null, winner: win, picks: s.every.picks, year, id: info.id, artist: info.artist, title: info.title, note: info.note || "" };
  clear(s); s.phase = "result";
  return win;
}
// Name that tune: +1 token. Marks only the last logged song.
export function named(s, yes) {
  if (!s.result || s.result.named !== undefined || s.result.every) return;
  s.result.named = yes; s.log[s.log.length - 1].named = yes;
  if (yes) give(s.teams[s.cur]);
}
export function skip(s) {
  const t = s.teams[s.cur];
  if (t.tokens < 1 || !s.song || s.phase !== "turn" || s.obj) return false;
  t.tokens--; s.song = null; s.gap = null; s.guess = null; return true;
}
// Objection: teams (not the placer) with a token, once per turn, not in double/everybody turns.
export const objectors = s => s.phase !== "turn" || !s.song || s.gap == null || s.obj || ["double", "every"].includes(s.mode) ? []
  : s.teams.map((_, i) => i).filter(i => i !== s.cur && s.teams[i].tokens > 0);
export function object(s, i) { if (!objectors(s).includes(i)) return false; s.teams[i].tokens--; s.obj = { team: i, gap: null }; return true; }
export function objGap(s, gap) { if (!s.obj || gap === s.gap) return false; s.obj.gap = gap; return true; }
// Wheel of Chaos on every 5th turn; Gift is applied right here.
export const MODES = ["double", "snippet", "gift", "every"];
export const wheelDue = s => s.wheel && !s.mode && (s.turn + 1) % 5 === 0;
export function spin(s, rnd = Math.random) {
  const k = Math.floor(rnd() * MODES.length); s.mode = MODES[k];
  if (s.mode === "gift") s.teams.forEach(t => give(t));
  return k;
}
export const hasWon = s => s.teams.some(t => t.cards.length >= s.win);
export function next(s) {
  if (hasWon(s)) { s.phase = "awards"; return; }
  s.cur = (s.cur + 1) % s.teams.length; s.turn++; s.mode = null; s.phase = "turn"; s.result = null; clear(s);
}
export const standings = s => s.teams.map((t, i) => ({ t, i })).sort((a, b) => b.t.cards.length - a.t.cards.length || a.i - b.i).map(x => x.t);

// End-of-game awards from the turn log. Ties: every tied team gets it. Teams with none get a Participation Trophy.
export function awards(s) {
  const n = s.teams.length, L = s.log.filter(e => !e.all), out = [], per = i => L.filter(e => e.team === i);
  const dec = i => { const c = {}; per(i).filter(e => !e.correct).forEach(e => { const d = Math.floor(e.year / 10) * 10; c[d] = (c[d] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0] || ["0", 0]; };
  const run = i => { let b = 0, r = 0; per(i).forEach(e => { r = e.correct ? r + 1 : 0; b = Math.max(b, r); }); return b; };
  const worst = i => per(i).reduce((a, e) => e.missBy > a.missBy ? e : a, { missBy: 0 });
  const A = (title, f, min, detail, notAll) => {
    const v = s.teams.map((_, i) => f(i)), m = Math.max(...v), teams = v.flatMap((x, i) => x === m ? [i] : []);
    if (m >= min && !(notAll && teams.length === n)) out.push({ title: typeof title === "function" ? title(teams[0]) : title, teams, detail: detail(teams[0], m) });
  };
  A("Time Traveller ⏳", i => per(i).filter(e => e.exact).length, 1, (i, m) => `${m} exact year${m > 1 ? "s" : ""}. Spooky.`);
  A("Way Off 🎯", i => worst(i).missBy, 1, i => { const e = worst(i); return `Missed by ${e.missBy} years: ${e.title} is from ${e.year}.`; });
  A(i => `Lost in the ${String(dec(i)[0]).slice(2)}s 🧭`, i => dec(i)[1], 1, (i, m) => `${m} wrong guess${m > 1 ? "es" : ""} in one decade.`); // shortcut: tied teams share the first team's decade in the title
  A("Hot Streak 🔥", run, 2, (i, m) => `${m} in a row.`);
  A("Objection Sustained ⚖️", i => L.filter(e => e.stolenBy === i).length, 1, (i, m) => `${m} card${m > 1 ? "s" : ""} stolen.`);
  A("Bench Warmers 🪑", i => per(i).length ? 1 - per(i).filter(e => e.correct).length / per(i).length : -1, 0.0001, () => "Lowest hit rate. Bless them.", true);
  A("Karaoke King 🎤", i => L.filter(e => e.team === i && e.named).length, 1, (i, m) => `Named ${m} tune${m > 1 ? "s" : ""}, title and artist.`);
  const none = s.teams.map((_, i) => i).filter(i => !out.some(a => a.teams.includes(i)));
  if (none.length) out.push({ title: "Participation Trophy 🏆", teams: none, detail: "For showing up. Truly." });
  return out;
}
