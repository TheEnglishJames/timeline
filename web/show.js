// Show business: host lines, synthesized sound effects, confetti/fireworks. No assets, no libraries.
const P = {
  intro: "{t}! Give them a hand, folks!|Here come {t}, fresh from rehearsal!|{t} walk in like they own the place.|Please welcome {t}, undefeated in their own heads!|{t}: charming, confident, slightly overdressed.|Put your hands together for {t}!|{t} have been practising in the mirror.|Ladies and gentlemen, {t}!|{t}, a name destined for the history books. Small ones.|Is it a band? Is it a plan? It's {t}!|{t} brought snacks and big opinions.|Look at {t} shining under those lights!|{t} promise they are only here for fun. Sure.|The crowd goes mild for {t}!|{t}, please try not to wave at the camera.",
  turn: "Next up, {t}! No pressure. Okay, a little.|{t}, the stage is yours. Don't trip.|Spotlight on {t}. Smile, you're on air!|{t}, your fans are waiting. All three of them.|Ready, {t}? The record spins when you say so.|Dust off those ears, {t}!|It's {t} o'clock! Spin that record.|{t}, confidence is half the game. Hearing is the other half.|Let's hear it for {t}! Now let's hear the song.|{t}, take a breath, take a bow, then take a guess.|The band is ready, {t}. Are you?|Showtime for {t}!|{t}, trust your gut. Or your cousin. Either works.|All eyes on {t}. No pressure at all.|Step up, {t}, the music business awaits!",
  playing: "Ooh, that one has a vibe.|No peeking at the year, it's rude.|Do I hear the 80s? Or is that a trick?|Tap your foot. It helps. Scientifically unproven.|Listen closely, the clue is in the hairspray.|Feel the production. Guess the decade.|That synth has secrets.|Sing along if you know it. Quietly, think of the neighbours.|Was this on the radio when you were small? Maybe.|Mmm. Suspiciously catchy.|I won't tell. My lips are sealed. Mostly.|Discuss amongst yourselves. Loudly.|Ears on, hands ready.|Is it old? Is it new? Is it Tuesday?|The drummer was definitely having fun here.",
  pre: "Are you sure? Totally sure? Okay then...|Drumroll, please... and no refunds!|The envelope, please!|I can feel the tension from here.|Fate is about to knock.|Hold your breath, everyone!|The moment of truth, brought to you by suspense.|Nobody blink!|Gulp. Here we go.|Cross your fingers. And your toes.|And the year is...|My knees are shaking. I'm a host, I'm allowed.|Brace yourselves, darlings.|This is it. This is the moment.|Silence in the studio!",
  correct: "Nailed it! Take a bow.|Ding ding! The crowd goes wild!|Correct! Somebody call the newspapers.|You have ears of gold. Slightly sticky, but gold.|Yes! That's how it's done.|Smooth. Very smooth.|The timeline thanks you.|Flawless. I'm almost jealous.|Right on the beat!|Look at you, a walking jukebox!|Correct! Do it again, I dare you.|Well, well, well. Someone did their homework.|A star is born. Again.|Spot on! The band is blushing.|Ten out of ten, would applaud again.",
  wrong: "Oof. That song is older than your excuses.|Close! Not close, but you tried.|The timeline says no. Politely.|Don't worry, that one fooled the band too.|Plot twist! Wrong decade.|Bold choice. Wrong, but bold.|The trombone has spoken.|Nobody saw that coming. Especially you.|Ouch. Let's call that a warm-up.|The card has left the building.|Shake it off. Literally, the card is shaking.|A for effort. The rest, not so much.|Time is a flat circle, and you landed on the wrong edge.|We've all been there. Mostly you, tonight.|Next time! There is always a next time.",
  jackpot: "JACKPOT! The exact year! Are you a witch?|Exactly right! Cha-ching!|The exact year?! Somebody check their pockets.|Bullseye! Coins for the clever!|Wow. Just wow. Have a token.|Spot-on to the year! I need a lie-down.|Jackpot! The slot machine weeps.|You knew the year?! Show-off. Lovely show-off.|Pure wizardry. Token granted!|Exact year, folks! Hold your applause. No, don't.|Ka-ching! That's one shiny token.|Do you have a time machine? Admit it.|The vault opens for you!|A perfect guess! The music gods approve.|Gold, gold, gold! Take the token.",
  streak: "Three in a row! Somebody stop them!|You're on fire! Please keep away from the curtains.|Hat trick! The crowd is losing it.|Hot streak! Don't jinx it. Too late.|A winning streak! The band wants your autograph.|Unstoppable! Well, stoppable by a 1974 B-side.|Is this a residency? You own this stage.|Back-to-back-to-back! Fancy footwork.|The streak lives! Long live the streak!|Careful, you'll make the rest of us look bad.|Pure rhythm. Pure streak.|Everything you touch turns to platinum.|Keep going, the lights love you!|The champions' chant begins...|Another one! You should be on a poster.",
  skip: "A token for a new tune? Smart shopping!|Skip! The record flies off the table.|Not feeling that one? Fair enough.|Token spent, new song incoming.|Changing the channel! Bold.|The DJ nods. Next record!|A clever dodge. Costly, but clever.|Out with the old tune, in with the new!|Swap! Don't blame me, I only host.|Token gone. Let's hope the next is kinder.|Plot twist: a different song!|Shhh, we'll pretend that never happened.|That one goes in the bin. A fresh one coming up.|Spending tokens like a pro!|Onward, and let's not look back!",
  win: "{t} win the show! Roll the confetti!|We have a champion: {t}! Flowers for everyone.|{t} take the crown. The rest take the bus.|Standing ovation for {t}!|{t}, the timeline is yours. Be gentle.|The show is over, and {t} stole it.|{t} conquer time itself. Tuesday suits them.|Champions! {t}, please sign the wall on your way out.|Gold medals for {t}. Chocolate medals for everyone else.|And the winner is... {t}! You knew.|{t} have heard everything. Twice.|What a performance, {t}! Encore, encore!|{t}: officially the smartest ears in the room.|A round of applause for {t}, please. Louder!|{t} win, but everyone sang. That's what counts.",
  m1: "So close it hurts.|Off by a whisker. A cruel whisker.|You could have licked that year. Next time.|A near miss. The card is crying quietly.|Hair's breadth! The wrong hair, but still.",
  m2: "In the neighbourhood. Wrong house.|Not far off, but the timeline noticed.|A respectable miss. Frame it.|Warm! Well, lukewarm.|Right era-ish. Wrong era-exactly.",
  m3: "A whole decade off. Bold.|That's a long way from home.|The song just waved goodbye from another decade.|Different hairstyle, different century-ish.|Did you guess with your eyes closed? Respect.",
  m4: "That's not a guess, that's a cry for help.|Two decades off. Time travel is not a defence.|You've placed it in the wrong geological era.|The song was sold before your parents were born. Or after.|Somewhere a historian just fainted.",
  steal: "Objection sustained! Daylight robbery!|The card changes hands. Courtroom gasp!|Stolen right from under their nose!|Order in the court! The thief walks free!|What a heist! The card now has a new owner.",
  every: "The crowd has spoken. Well, a year-shaped crowd.|Everybody guessed, one team shone!|A group effort, a single winner!|And the closest year goes to...|Mob wisdom, tonight on stage!",
  obj: "OBJECTION! The court is in session!|Hold it! Somebody smells a wrong answer!|Ooh, drama! Where do you think it goes?|The plot thickens, like a good gravy.|A challenger enters the ring!",
  spin: "Spin it! Spin it! The Wheel of Chaos awaits!|Round and round she goes, where she stops, nobody knows!|Hold on to your hats, it's chaos o'clock!|The wheel has been waiting all night for this.|Lights down, wheel up!",
  award: "And the award goes to...|Drumroll, please... the envelope is open!|A very special prize tonight, folks!|Dry your eyes, here comes a trophy!|Let's hear it for our next honouree!|The judges had a long argument about this one.",
  forfeit: "Sing the chorus of any song, loudly, in a funny voice.|Do your best air guitar for 10 seconds.|The other teams choose your next spot on the line.|Speak only in song titles until your next turn.|Hum the next song's melody. Everyone else guesses nothing.|Strike a rockstar pose until the next song starts.|Say your team name like a movie trailer voice.|Do a catwalk across the room.|Give a one-sentence acceptance speech for an award you did not win.|Talk like a robot until your next turn.|Dance for the whole next song intro.|Compliment every other team, sincerely, in 10 seconds.|Sing happy birthday to the nearest person in opera style.|Do your best impression of the host.|Pretend to be a news anchor and report your own mistake.|Whisper everything until your next turn.|Mime the song title for 15 seconds. No sounds!|Name three songs from the same year as the answer, or sit out the confetti.|Do 5 dramatic slow-motion jumping jacks.|Pick a teammate to give you a nickname for the night.|Do a dramatic gasp whenever anyone says the word 'year'.|Do the robot dance for 10 seconds.|Tell the room your most embarrassing karaoke memory.|Pretend you're a pirate until your next turn.|Let another team pick a silly hat from whatever is nearby.|Give your teammate a high five every time they speak.|Strike a different pose each time someone says 'song'.|Introduce yourself to the room as a famous musician.|Do your best sad violin impression.|Wave like royalty until your next turn.",
  pun: "The Bee Geezers|Spice Ghouls|Rolling Scones|Guns N' Roses Tea|Wham! Bam! Thank You Ma'am|Simply Red Hot Chilli Peppers|Beyonce Knowles-Bread|Fleetwood Mac and Cheese|Earth, Wind & Fire Alarm|Back Street Boyz II Men|Elvis Parsley|Taylor Shift|Duran Duran Duran|The Chainsmokers (Not Really)|Daft Punk Rock Pie|Billie Eyelash|Kanye Rest|Ed Sheeran-Wrap|Lady Gaga Ooh La La|Pink Floyd the Dog|The Ramones Left|Vanilla Ice Ice Maybe|Wet Wet Wet Paint|Oasis Water|AC/DC Current|Tears for Beers|Meat Loaf and Fishes|The Beatloaves",
};
for (const k in P) P[k] = P[k].split("|");
const last = {};
export function say(k, t = "") { // random line, never the same twice in a row
  const p = P[k]; let l;
  do l = p[Math.floor(Math.random() * p.length)]; while (l === last[k] && p.length > 1);
  return (last[k] = l).replaceAll("{t}", t);
}
export const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;

// --- sound ---
export let muted = localStorage.getItem("mute") === "1";
export const toggleMute = () => { localStorage.setItem("mute", (muted = !muted) ? "1" : "0"); return muted; };
export const hook = { duck: () => {} }; // app sets: duck(true/false) lowers Spotify volume
let ctx;
const ac = () => ctx ||= new (window.AudioContext || window.webkitAudioContext)();
document.addEventListener("pointerdown", () => { try { ac().resume(); } catch {} }, true); // iOS: unlock inside a gesture
const tone = (type, f, t, d, v = .2, f1 = f) => {
  const o = ctx.createOscillator(), a = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
  a.gain.setValueAtTime(.0001, t); a.gain.exponentialRampToValueAtTime(v, t + .02); a.gain.exponentialRampToValueAtTime(.0001, t + d);
  o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + d + .05);
};
const noise = (t, d, v, hp = 500) => {
  const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d), ctx.sampleRate), x = b.getChannelData(0);
  for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), a = ctx.createGain();
  s.buffer = b; f.type = "highpass"; f.frequency.value = hp;
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.0001, t + d);
  s.connect(f).connect(a).connect(ctx.destination); s.start(t);
};
const SFX = { // each returns its length in seconds
  drum: t => { for (let k = 0; k < 36; k++) { const u = k / 36; noise(t + u * 1.9, .08, .05 + .25 * u, 200); tone("triangle", 110, t + u * 1.9, .1, .05 + .2 * u, 70); } noise(t + 2, .6, .3, 3000); return 2.6; },
  ding: t => { [523, 659, 784, 1047].forEach((f, i) => tone("triangle", f, t + i * .1, .5, .22)); return 1; },
  wrong: t => { [[311, 0, .45], [294, .5, .45], [277, 1, .45], [262, 1.5, 1]].forEach(([f, o, d], i) => tone("sawtooth", f, t + o, d, .1, i === 3 ? 190 : f)); return 2.6; },
  coin: t => { for (let i = 0; i < 5; i++) { tone("square", 988, t + i * .12, .08, .1); tone("square", 1319, t + i * .12 + .08, .3, .1); } return 1.2; },
  win: t => { for (let i = 0; i < 120; i++) noise(t + Math.random() * 3, .04, .12, 1500);
    [[523, 0], [523, .2], [523, .4], [659, .6], [784, 1], [1047, 1.4]].forEach(([f, o]) => tone("square", f, t + o, .4, .09)); return 3.5; },
};
export function fx(name) {
  if (muted) return;
  try { const d = SFX[name](ac().currentTime); hook.duck(true); setTimeout(() => hook.duck(false), d * 1000); } catch {}
}

// --- confetti / fireworks (one canvas, removed when empty) ---
const COLS = ["#FF6B5B", "#FFC233", "#3DDC97", "#5B9BFF", "#F25CA2", "#A47CFF", "#F4F1FA"];
let cv, parts = [], raf = 0;
export function burst(n, x, y, o = {}) {
  if (calm) return;
  if (!cv) { cv = document.createElement("canvas"); cv.className = "fxc"; cv.width = innerWidth; cv.height = innerHeight; document.body.append(cv); }
  const one = o.fw && COLS[Math.floor(Math.random() * 6)];
  for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = (o.spd || 12) * (.3 + Math.random() * .7);
    parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (o.up || 0), c: one || COLS[i % COLS.length], r: 3 + Math.random() * 4, life: 1, d: o.fw ? .014 : .007, g: o.fw ? .12 : .3 }); }
  raf ||= requestAnimationFrame(loop);
}
function loop() {
  const c = cv.getContext("2d"); c.clearRect(0, 0, cv.width, cv.height);
  parts = parts.filter(p => p.life > 0 && p.y < cv.height + 20);
  for (const p of parts) { p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= .99; p.life -= p.d; c.globalAlpha = Math.max(p.life, 0); c.fillStyle = p.c; c.fillRect(p.x, p.y, p.r * 1.6, p.r); }
  if (parts.length) raf = requestAnimationFrame(loop); else { cv.remove(); cv = null; raf = 0; }
}
export const confetti = () => burst(140, innerWidth / 2, innerHeight * .35, { up: 8 });
export const fireworks = () => { for (let i = 0; i < 8; i++) setTimeout(() => burst(70, innerWidth * (.15 + Math.random() * .7), innerHeight * (.12 + Math.random() * .35), { fw: 1, spd: 7 }), i * 450); };
export function jackpot() { // coin shower + big word; CSS hides the coins under reduced motion
  const d = document.createElement("div"); d.className = "jackpot";
  d.innerHTML = '<b class="bb">JACKPOT</b>' + Array.from({ length: 14 }, (_, i) => `<i style="left:${4 + i * 6.7}%;animation-delay:${(i % 5) * .15}s"></i>`).join("");
  document.body.append(d); setTimeout(() => d.remove(), 2800);
}
