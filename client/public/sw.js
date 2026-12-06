// Momentum India service worker: static-asset cache only.
// HTML navigations are NEVER cached and always go to the network, so a stale
// shell can never be served: the old worker (mi-v1) precached "/" and cached
// every navigation response, falling back to the cached shell on failure —
// if that shell's chunk hashes no longer existed, the page sat on the loading
// splash forever. API and admin requests are never cached either, so live
// scores, medal tables and moderation can never be served stale.
const CACHE = "mi-v2";
const PRECACHE = ["/favicon.svg", "/manifest.webmanifest"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.pathname.startsWith("/api") || url.pathname.startsWith("/admin")) return;
  // Same-origin only (v1.4.12): cross-origin subresources — notably the
  // Leaflet tile hosts — must fail honestly.
  if (url.origin !== self.location.origin) return;
  // Static assets only: cache-first. Everything else (navigations and other
  // pages) goes to the network explicitly — respondWith(fetch()) rather than
  // returning early, so a failed navigation fails fast instead of hanging on
  // the worker. No caching, no cached-shell fallback, so a failed navigation
  // fails honestly instead of serving a possibly-stale shell.
  const isStatic = url.pathname.startsWith("/assets/") || url.pathname.startsWith("/img/") || url.pathname.startsWith("/fonts/");
  if (!isStatic) {
    e.respondWith(fetch(e.request));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
    return res;
  })));
});
