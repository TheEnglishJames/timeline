const KEY = "library", SEL = "libsel"; // library = [{pid, name, songs, added}] imported in the app; SEL = selected pids
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function load() {
  if (!localStorage.getItem(KEY)) { // one-time move from the old {name: songs} format
    const old = JSON.parse(localStorage.getItem("userdecks") || "{}");
    const lib = Object.entries(old).map(([name, songs]) => ({ pid: "m:" + name, name, songs, added: Date.now() }));
    if (lib.length) localStorage.setItem(KEY, JSON.stringify(lib));
  }
  try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; }
}
// Same pid = refresh of that playlist (replaced); a different playlist with a taken name gets " (2)". Returns the final name.
export function saveUserDeck(pid, name, songs) {
  const lib = load().filter(d => d.pid !== pid); let n = name, k = 2;
  while (lib.some(d => d.name === n)) n = `${name} (${k++})`;
  localStorage.setItem(KEY, JSON.stringify([...lib, { pid, name: n, songs, added: Date.now() }]));
  return n;
}
const merge = ds => { const seen = new Set(); return ds.flatMap(d => d.songs).filter(c => !seen.has(c.id) && seen.add(c.id)); };
console.assert(merge([{ songs: [{ id: "a" }, { id: "b" }] }, { songs: [{ id: "b" }, { id: "c" }] }]).length === 3);
const TRASH = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>';

// Library of playlists (bundled + imported). Tap cards to select; the selection is merged into one deck.
// Returns { current(): {name, deck, count}, add(pid) } (add = select a freshly saved playlist).
export async function setupLibrary(root, file, onChange) {
  const names = await (await fetch("decks/decks.json")).json();
  const built = await Promise.all(names.map(async f => ({ pid: "b:" + f, name: f.replace(/\.json$/, "").replace(/^./, c => c.toUpperCase()), builtin: 1, songs: await (await fetch("decks/" + f)).json() })));
  let sel = new Set(JSON.parse(localStorage.getItem(SEL) || "null") || [built[0]?.pid]);
  const items = () => [...built, ...load()];
  // A removed bundled deck may still be the stored selection: fall back to the first one.
  if (sel.size && !items().some(d => sel.has(d.pid))) sel = new Set([built[0]?.pid]);
  const current = () => { const ch = items().filter(d => sel.has(d.pid)); return { name: ch.map(d => d.name).join(" + "), deck: merge(ch), count: ch.length }; };
  const render = () => {
    const all = items(); sel = new Set(all.filter(d => sel.has(d.pid)).map(d => d.pid));
    localStorage.setItem(SEL, JSON.stringify([...sel]));
    root.innerHTML = all.map(d => `<div class="box lib${sel.has(d.pid) ? " on" : ""}"><button class="grow libt" data-id="${esc(d.pid)}" aria-pressed="${sel.has(d.pid)}"><b>${esc(d.name)}</b><small>${d.songs.length} songs</small></button>`
      + (d.builtin ? "" : `<button class="sq" data-del="${esc(d.pid)}" aria-label="Delete ${esc(d.name)}">${TRASH}</button>`) + `</div>`).join("");
    onChange(current());
  };
  root.onclick = e => {
    const b = e.target.closest("[data-id],[data-del]"); if (!b) return;
    if (b.dataset.del) {
      const d = load().find(x => x.pid === b.dataset.del);
      if (!d || !confirm(`Delete “${d.name}” from the library?`)) return;
      localStorage.setItem(KEY, JSON.stringify(load().filter(x => x.pid !== d.pid)));
    } else sel.has(b.dataset.id) ? sel.delete(b.dataset.id) : sel.add(b.dataset.id);
    render();
  };
  const add = pid => { sel.add(pid); render(); };
  file.onchange = async () => { // deck.json from the Python pipeline
    const f = file.files[0]; if (!f) return;
    try {
      const songs = JSON.parse(await f.text());
      if (!Array.isArray(songs) || !songs.length || !songs.every(c => c.id && c.year && c.title)) throw 0;
      saveUserDeck("f:" + f.name, f.name.replace(/\.json$/i, ""), songs); add("f:" + f.name);
    } catch { alert("Invalid deck.json"); }
    file.value = "";
  };
  render();
  return { current, add };
}
export async function keepAwake() {
  const get = async () => { try { await navigator.wakeLock?.request("screen"); } catch {} };
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && get());
  get();
}
