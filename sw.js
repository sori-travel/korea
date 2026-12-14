// Sori Korea v2 (26-12-14), from sw v1 (26-12-03). The page, guide_data.js and chime.wav always come fresh from the internet; the saved copy is used only offline.
// Photos and recordings come from the saved copy (sorikr-dl) only if downloaded with "Download for offline"; otherwise from the internet.
// v2: only the app page itself (./ or index.html, status 200) is saved as "./". v1 saved every page it opened as "./",
//     so privacy.html or a 404 page could replace the app page offline. The cache name moves to sorikr-v2 so old copies are dropped.
const C = "sorikr-v2", DL = "sorikr-dl", KEEP = [C, DL];
const BASE = ["guide_data.js", "chime.wav"];
self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(c => Promise.all([c.add(new Request("./", { cache: "reload" })), ...BASE.map(f => c.add(new Request(f, { cache: "reload" })).catch(() => {}))])));
});
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("sorikr-") && !KEEP.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
async function ranged(res, req) {  // the audio player asks for byte ranges, so answer with 206
  const r = req.headers.get("range"); if (!r) return res;
  const buf = await res.arrayBuffer(), n = buf.byteLength, m = /bytes=(\d*)-(\d*)/.exec(r);
  let s = 0, en = n - 1;
  if (m && m[1]) { s = +m[1]; if (m[2]) en = Math.min(+m[2], n - 1); } else if (m && m[2]) { s = Math.max(0, n - +m[2]); }
  return new Response(buf.slice(s, en + 1), { status: 206, headers: { "Content-Type": res.headers.get("Content-Type") || "audio/mpeg",
    "Content-Range": `bytes ${s}-${en}/${n}`, "Content-Length": String(en - s + 1), "Accept-Ranges": "bytes" } });
}
self.addEventListener("fetch", e => {
  const req = e.request; if (req.method !== "GET") return;
  const u = new URL(req.url); if (u.origin !== location.origin) return;
  const scope = new URL(self.registration.scope).pathname, rel = u.pathname.startsWith(scope) ? u.pathname.slice(scope.length) : "";
  if (req.mode === "navigate") {
    const home = rel === "" || rel === "index.html";
    e.respondWith(fetch(req.url, { cache: "no-cache", credentials: "same-origin" }).then(r => {
      if (home && r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put("./", copy)); } return r;
    }).catch(() => home ? caches.open(C).then(c => c.match("./")).then(hit => hit || Response.error()) : Response.error()));
  } else if (BASE.includes(rel)) {
    e.respondWith(fetch(req.url, { cache: "no-cache" }).then(r => {
      if (r.ok) { const copy = r.clone(); caches.open(C).then(c => c.put(rel, copy)); } return r;
    }).catch(() => caches.open(C).then(c => c.match(rel)).then(hit => hit ? ranged(hit, req) : Response.error())));
  } else if (rel.startsWith("images/") || rel.startsWith("audio/")) {
    e.respondWith(caches.open(DL).then(c => c.match(u.origin + u.pathname)).then(hit => hit ? ranged(hit, req) : fetch(req)));
  }
});
