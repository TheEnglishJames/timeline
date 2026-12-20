import assert from "node:assert";
import { okPlace, newGame, reveal, revealDouble, revealEvery, hold, named, skip, object, objGap, objectors, spin, wheelDue, awards, missBy, next, hasWon, standings } from "./game.js";
const C = ys => ys.map((year, i) => ({ id: "i" + i, year, artist: "a", title: "t" }));
const cs = C([1980, 1990, 2000]);
assert(okPlace(cs, 0, 1970) && okPlace(cs, 0, 1980) && !okPlace(cs, 0, 1981));       // before first, equal edge
assert(okPlace(cs, 3, 2000) && okPlace(cs, 3, 2010) && !okPlace(cs, 3, 1999));       // after last, equal edge
assert(okPlace(cs, 1, 1980) && okPlace(cs, 1, 1990) && !okPlace(cs, 1, 1991));       // between
assert(okPlace([], 0, 1234));                                                         // empty timeline
const deck = C([1970, 1971, 1972, 1973, 1974, 1975]);
const { state: s, dealt } = newGame([{ name: "A", sym: "●" }, { name: "B" }], 2, { bonus: true }, "d", deck, []);
assert.equal(dealt.length, 2); assert.equal(s.teams[0].sym, "●"); assert(s.teams.every(t => t.cards.length === 1));
s.teams[0].cards = [{ id: "x", year: 1990, artist: "", title: "" }];
s.gap = 0; assert(!reveal(s, { year: 2000, artist: "", title: "" })); assert.equal(s.teams[0].cards.length, 1); // wrong -> discarded
s.phase = "turn"; s.gap = 1; assert(reveal(s, { year: 1990, artist: "", title: "" })); assert.equal(s.teams[0].cards.length, 2);
assert.equal(s.teams[0].tokens, 1);                                                   // starts with 1; no guess -> no extra
s.teams[0].cards.pop(); s.phase = "turn"; s.gap = 1; s.guess = 1990;
assert(reveal(s, { year: 1990, artist: "", title: "" }) && s.result.exact && s.teams[0].tokens === 2 && s.guess === null);
s.teams[0].cards.pop(); s.phase = "turn"; s.gap = 1; s.guess = 1991;
reveal(s, { year: 1990, artist: "", title: "" }); assert(!s.result.exact && s.teams[0].tokens === 2);  // off by one
s.teams[0].cards.pop(); s.phase = "turn"; s.gap = 1; s.guess = false; s.bonus = false;
reveal(s, { year: 1990, artist: "", title: "" }); assert.equal(s.teams[0].tokens, 2); s.bonus = true;
assert(hasWon(s)); next(s); assert.equal(s.phase, "awards");
s.phase = "turn"; s.song = "q"; s.teams[0].tokens = 1;
assert(skip(s) && s.teams[0].tokens === 0 && s.song === null);
s.song = "q"; assert(!skip(s));
const t = newGame([{ name: "A" }, { name: "B" }], 5, {}, "d", deck, []).state;
next(t); assert.equal(t.cur, 1); next(t); assert.equal(t.cur, 0);
t.teams[1].cards.push(...C([1, 2])); assert.equal(standings(t)[0].name, "B");

// fresh 3-team game with known timelines
const mk = (o = {}) => { const g = newGame([{ name: "A" }, { name: "B" }, { name: "C" }], 5, o, "d", deck, []).state; g.teams[0].cards = C([1980, 2000]); g.teams[1].cards = C([1990]); g.teams[2].cards = C([1970]); return g; };
const info = (year, id = "n") => ({ id, year, artist: "x", title: "y" });
// tokens: start 1, cap 5, named
let g = mk(); assert(g.teams.every(t => t.tokens === 1));
g.teams[0].tokens = 5; g.result = {}; g.log.push({}); named(g, true); assert.equal(g.teams[0].tokens, 5); assert(g.log[0].named);
named(g, false); assert.equal(g.result.named, true);                                  // answered once only
// miss distance
assert.equal(missBy(cs, 0, 1975), 0); assert.equal(missBy(cs, 0, 1990), 10); assert.equal(missBy(cs, 3, 1980), 20); assert.equal(missBy(cs, 1, 1999), 9);
// objection: needs placement, other team with token, once; token spent
g = mk(); g.song = "n"; assert.deepEqual(objectors(g), []);                          // not placed yet
g.gap = 0; assert.deepEqual(objectors(g), [1, 2]); g.teams[2].tokens = 0; assert.deepEqual(objectors(g), [1]);
assert(!object(g, 0) && !object(g, 2)); assert(object(g, 1) && g.teams[1].tokens === 0 && !object(g, 1));
assert(!objGap(g, 0) && objGap(g, 2));                                               // must differ from the placed gap
// placer right: keeps card, objector's token still spent
reveal(g, info(1970)); assert.equal(g.teams[0].cards.length, 3); assert.equal(g.teams[1].cards.length, 1); assert.equal(g.teams[1].tokens, 0); assert.equal(g.result.stolen, null);
// placer wrong, objector right: steal into sorted position
g = mk(); g.song = "n"; g.gap = 2; object(g, 1); objGap(g, 0); reveal(g, info(1970));
assert.equal(g.teams[0].cards.length, 2); assert.deepEqual(g.teams[1].cards.map(c => c.year), [1970, 1990]); assert.equal(g.result.stolen, 1); assert.equal(g.log[0].stolenBy, 1);
// both wrong: discarded
g = mk(); g.song = "n"; g.gap = 2; object(g, 1); objGap(g, 1); reveal(g, info(1970));
assert.equal(g.teams[0].cards.length, 2); assert.equal(g.teams[1].cards.length, 1); assert.equal(g.teams[1].tokens, 0);
// double or nothing: both right keep both, else lose both
g = mk(); g.mode = "double"; g.song = "a"; g.gap = 0; hold(g); assert.equal(g.pend.length, 1); g.song = "b"; g.gap = 2;
assert.equal(revealDouble(g, [info(1970, "a"), info(2010, "b")]), true); assert.deepEqual(g.teams[0].cards.map(c => c.year), [1970, 1980, 2000, 2010]); assert.equal(g.log.length, 2);
g = mk(); g.mode = "double"; g.song = "a"; g.gap = 0; hold(g); g.song = "b"; g.gap = 0;
assert.equal(revealDouble(g, [info(1970, "a"), info(2010, "b")]), false); assert.equal(g.teams[0].cards.length, 2); assert(g.log.every(e => !e.correct));
// everybody plays: closest wins, tie -> nobody
g = mk(); g.every = { picks: [1990, 1985, 1960] }; assert.equal(revealEvery(g, info(1984)), 1); assert.deepEqual(g.teams[1].cards.map(c => c.year), [1984, 1990]);
g = mk(); g.every = { picks: [1990, 1980, 1960] }; assert.equal(revealEvery(g, info(1985)), null); assert.equal(g.teams[0].cards.length, 2);
g = mk(); g.every = { picks: [1990, 1980, 1960] }; assert.equal(revealEvery(g, info(1980)), 1);
// wheel: every 5th turn, gift gives everyone a token (cap 5)
g = mk({ wheel: true }); assert(!wheelDue(g)); g.turn = 4; assert(wheelDue(g)); g.teams[0].tokens = 5;
assert.equal(spin(g, () => 0.5), 2); assert.equal(g.mode, "gift"); assert(!wheelDue(g)); assert.deepEqual(g.teams.map(t => t.tokens), [5, 2, 2]);
g.result = null; next(g); assert.equal(g.mode, null); assert.equal(g.turn, 5);
// awards
const E = (team, year, correct, o = {}) => ({ team, year, title: "t", artist: "a", correct, missBy: correct ? 0 : 5, exact: false, stolenBy: null, named: false, ...o });
g = mk(); g.log = [E(0, 1985, true, { exact: true }), E(0, 1986, true), E(1, 1985, false, { missBy: 30, stolenBy: 0 }), E(1, 1987, false), E(1, 1995, true, { named: true })];
let aw = awards(g); const by = t => aw.find(a => a.title.startsWith(t));
assert.deepEqual(by("Time Traveller").teams, [0]); assert.deepEqual(by("Way Off").teams, [1]); assert(by("Way Off").detail.includes("30"));
assert.deepEqual(by("Lost in the 80s").teams, [1]); assert.deepEqual(by("Hot Streak").teams, [0]); assert.deepEqual(by("Objection").teams, [0]);
assert.deepEqual(by("Bench").teams, [1]); assert.deepEqual(by("Karaoke").teams, [1]); assert.deepEqual(by("Participation").teams, [2]);
// ties: all tied teams get it; no participation when everyone has one
g = mk(); g.log = [E(0, 1985, true, { exact: true }), E(1, 1985, true, { exact: true }), E(2, 1985, true)]; aw = awards(g);
assert.deepEqual(by("Time Traveller").teams, [0, 1]); assert.deepEqual(by("Participation").teams, [2]);
g.log.push(E(2, 1985, true, { exact: true })); aw = awards(g); assert.deepEqual(by("Time Traveller").teams, [0, 1, 2]) ; assert(!by("Participation"));
console.log("ok");
