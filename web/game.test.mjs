import assert from "node:assert";
import { okPlace, newGame, reveal, skip, next, hasWon, standings } from "./game.js";
const C = ys => ys.map((year, i) => ({ id: "i" + i, year, artist: "a", title: "t" }));
const cs = C([1980, 1990, 2000]);
assert(okPlace(cs, 0, 1970) && okPlace(cs, 0, 1980) && !okPlace(cs, 0, 1981));       // before first, equal edge
assert(okPlace(cs, 3, 2000) && okPlace(cs, 3, 2010) && !okPlace(cs, 3, 1999));       // after last, equal edge
assert(okPlace(cs, 1, 1980) && okPlace(cs, 1, 1990) && !okPlace(cs, 1, 1991));       // between
assert(okPlace([], 0, 1234));                                                         // empty timeline
const deck = C([1970, 1971, 1972, 1973, 1974, 1975]);
const { state: s, dealt } = newGame([{ name: "A", sym: "●" }, { name: "B" }], 2, true, "d", deck, []);
assert.equal(dealt.length, 2); assert.equal(s.teams[0].sym, "●"); assert(s.teams.every(t => t.cards.length === 1));
s.teams[0].cards = [{ id: "x", year: 1990, artist: "", title: "" }];
s.gap = 0; assert(!reveal(s, { year: 2000, artist: "", title: "" })); assert.equal(s.teams[0].cards.length, 1); // wrong -> discarded
s.phase = "turn"; s.gap = 1; assert(reveal(s, { year: 1990, artist: "", title: "" })); assert.equal(s.teams[0].cards.length, 2);
assert.equal(s.teams[0].tokens, 0);                                                   // no guess -> no token
s.teams[0].cards.pop(); s.phase = "turn"; s.gap = 1; s.guess = 1990;
assert(reveal(s, { year: 1990, artist: "", title: "" }) && s.result.exact && s.teams[0].tokens === 1 && s.guess === null);
s.teams[0].cards.pop(); s.phase = "turn"; s.gap = 1; s.guess = 1991;
reveal(s, { year: 1990, artist: "", title: "" }); assert(!s.result.exact && s.teams[0].tokens === 1);  // off by one
s.teams[0].cards.pop(); s.phase = "turn"; s.gap = 1; s.guess = false; s.bonus = false;
reveal(s, { year: 1990, artist: "", title: "" }); assert.equal(s.teams[0].tokens, 1); s.bonus = true;
assert(hasWon(s)); next(s); assert.equal(s.phase, "won");
s.phase = "turn"; s.song = "q"; s.teams[0].tokens = 1;
assert(skip(s) && s.teams[0].tokens === 0 && s.song === null);
s.song = "q"; assert(!skip(s));
const t = newGame([{ name: "A" }, { name: "B" }], 5, false, "d", deck, []).state;
next(t); assert.equal(t.cur, 1); next(t); assert.equal(t.cur, 0);
t.teams[1].cards.push(...C([1, 2])); assert.equal(standings(t)[0].name, "B");
console.log("ok");
