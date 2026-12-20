export async function setupDeckPicker(sel, file, onDeck) {
  const names = await (await fetch("decks/decks.json")).json();
  sel.innerHTML = names.map(n => `<option>${n}</option>`).join("");
  const load = async () => onDeck(sel.value, await (await fetch("decks/" + sel.value)).json());
  sel.onchange = load;
  file.onchange = async () => {
    const f = file.files[0]; if (!f) return;
    try { onDeck("upload:" + f.name, JSON.parse(await f.text())); } catch { alert("Invalid deck.json"); }
  };
  await load();
}
export async function keepAwake() {
  const get = async () => { try { await navigator.wakeLock?.request("screen"); } catch {} };
  document.addEventListener("visibilitychange", () => document.visibilityState === "visible" && get());
  get();
}
