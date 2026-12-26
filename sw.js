const CACHE_NAME = "khaneh-sefid-20261226-username-v1";
const CORE = ["./", "./index.html", "./style.css?v=20261226-username-1", "./app.js?v=20261226-username-1", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "./logo-khaneh-sefid.png", "./bank-accounts.js"];
const NETWORK_FIRST = new Set(["/", "/index.html", "/app.js", "/style.css", "/sw.js"]);
self.addEventListener("install", event => { self.skipWaiting(); event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(CORE))); });
self.addEventListener("activate", event => { event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", event => {
 if (event.request.method !== "GET") return;
 const url = new URL(event.request.url); if (url.origin !== self.location.origin) return;
 const path = url.pathname; const isShell = NETWORK_FIRST.has(path) || event.request.mode === "navigate";
 if (isShell) {
  event.respondWith(fetch(event.request, {cache:"no-store"}).then(response => { if(response && response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(event.request,copy));} return response; }).catch(() => caches.match(event.request).then(hit => hit || caches.match("./index.html"))));
  return;
 }
 event.respondWith(caches.match(event.request).then(hit => hit || fetch(event.request).then(response => { if(response && response.ok){const copy=response.clone();caches.open(CACHE_NAME).then(cache=>cache.put(event.request,copy));} return response; })));
});
