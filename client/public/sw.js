// Momentum India service worker: media/font asset cache only.
// HTML navigations and /assets/* JS/CSS modules are NEVER cached by the SW
// and always go straight to the network, preventing stale shell/chunk mismatches
// after deploys. API and admin requests are never cached either.
const CACHE = "mi-v3";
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
  if (url.origin !== self.location.origin) return;
  // Never intercept HTML navigations or hashed /assets/ JS/CSS chunks with cached responses
  const isMedia = url.pathname.startsWith("/img/") || url.pathname.startsWith("/fonts/");
  if (!isMedia || e.request.mode === "navigate") {
    e.respondWith(fetch(e.request));
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
    }
    return res;
  })));
});
