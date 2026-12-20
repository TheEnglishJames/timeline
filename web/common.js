const mine = () => JSON.parse(localStorage.getItem("userdecks") || "{}"); // decks imported in the app
export const saveUserDeck = (name, deck) => localStorage.setItem("userdecks", JSON.stringify({ ...mine(), [name]: deck }));
// Returns reload(pickName?): refreshes the list (after an import) and selects that imported deck.
export async function setupDeckPicker(sel, file, onDeck) {
  const names = await (await fetch("decks/decks.json")).json();
  const fill = () => sel.replaceChildren(...names.map(n => new Option(n)), ...Object.keys(mine()).map(n => new Option("📱 " + n, "local:" + n)));
  const load = async () => onDeck(sel.value, sel.value.startsWith("local:") ? mine()[sel.value.slice(6)] : await (await fetch("decks/" + sel.value)).json());
  sel.onchange = load;
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    try { onDeck("upload:" + f.name, JSON.parse(await f.text())); } catch { alert("Invalid deck.json"); }
  };
  fill(); await load();
  return pick => { fill(); if (pick) sel.value = "local:" + pick; return load(); };
}
export async function keepAwake() {
  const get = async () => { try { await navigator.wakeLock?.request("screen"); } catch {} };
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && get());
  get();
}
