const CACHE = "escala-seguranca-v2.4.2";
const ASSETS = ["./", "index.html", "config.js", "cli.js", "app.js", "style.css", "manifest.json",
  "qr.svg", "simbolo-cso.svg", "icone-cso.svg", "escala.html", "saldodefolgas.html", "configuracoes.html"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.includes("/api/")) return;
  // Rede primeiro: nunca prender o usuário em versão antiga; cache é o plano offline.
  e.respondWith(fetch(e.request).then(resp => {
    const copy = resp.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy));
    return resp;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })
    .then(hit => hit || caches.match("index.html"))));
});
