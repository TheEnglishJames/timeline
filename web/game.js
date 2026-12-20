// Pure game logic. State is plain JSON so it can be persisted as-is.
export const okPlace = (cards, gap, year) => {
  const p = cards[gap - 1], n = cards[gap];
  return (!p || p.year <= year) && (!n || year <= n.year);
};
const card = c => ({ id: c.id, year: +c.year, artist: c.artist, title: c.title });

// Returns { state, dealt } where dealt = ids given as starting cards.
export function newGame(teams, win, bonus, deckName, deck, playedIds, rnd = Math.random) {
  const left = deck.filter(c => !playedIds.includes(c.id)), dealt = [];
  const ts = teams.map(t => {
    const cards = [];
    if (left.length) { const c = left.splice(Math.floor(rnd() * left.length), 1)[0]; cards.push(card(c)); dealt.push(c.id); }
    return { name: t.name, sym: t.sym || "", members: t.members || "", cards, tokens: 0 };
  });
  return { state: { deckName, win, bonus, teams: ts, cur: 0, song: null, gap: null, guess: null, phase: "turn", result: null }, dealt };
}
// guess: exact-year bonus pick (number), false = "no guess", null = not set.
export const reveal = (s, info) => {
  const t = s.teams[s.cur], year = +info.year, ok = okPlace(t.cards, s.gap, year);
  const exact = !!s.bonus && s.guess === year;
  if (ok) t.cards.splice(s.gap, 0, card(info));
  if (exact) t.tokens++;
  s.result = { ok, exact, gap: s.gap, guess: s.guess, year, artist: info.artist, title: info.title, note: info.note || "" };
  s.song = null; s.gap = null; s.guess = null; s.phase = "result";
  return ok;
};
export function skip(s) {
  const t = s.teams[s.cur];
  if (!s.bonus || t.tokens < 1 || !s.song || s.phase !== "turn") return false;
  t.tokens--; s.song = null; s.gap = null; s.guess = null; return true;
}
export const hasWon = s => s.teams[s.cur].cards.length >= s.win;
export function next(s) {
  if (hasWon(s)) { s.phase = "won"; return; }
  s.cur = (s.cur + 1) % s.teams.length; s.phase = "turn"; s.result = null; s.song = null; s.gap = null; s.guess = null;
}
export const standings = s => s.teams.map((t, i) => ({ t, i })).sort((a, b) => b.t.cards.length - a.t.cards.length || a.i - b.i).map(x => x.t);
