// Network-first so pushes show up immediately; cache is only the offline fallback. Spotify/MusicBrainz calls are cross-origin and skipped.
const C = "yd-v1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(clients.claim()));
self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET" || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => {
    const copy = res.clone();
    if (res.ok) caches.open(C).then(c => c.put(r, copy));
    return res;
  }).catch(() => caches.match(r, { ignoreSearch: true })));
});
