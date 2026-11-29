// stonks' service worker:
// 1. receives files shared to the installed app (Android's share menu → "Stonks"), e.g. a flatex
//    PDF confirmation, and keeps them in Cache Storage ("stonks-share") for the page to import;
// 2. keeps the app's own files on the device ("stonks-app") so it starts fast, also on slow networks:
//    versioned scripts/styles (…?v=N) and the Firebase SDK never change once published → served from
//    the device; fonts and icons → from the device, refreshed in the background; the page itself →
//    from the network first (a new version shows right away), the device copy only when the network
//    is slow (3 s) or offline. Prices, holdings and everything else always come from the network.
const SHARE_CACHE = "stonks-share";
const APP_CACHE = "stonks-app";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method === "POST" && url.pathname.endsWith("/share")) return e.respondWith(receive(req));
  if (req.method !== "GET") return;
  const own = url.origin === self.location.origin;
  if (own && req.mode === "navigate") return e.respondWith(pageFirst(req));
  if ((own && url.searchParams.has("v")) || url.href.startsWith("https://www.gstatic.com/firebasejs/")) return e.respondWith(keep(req));
  if (own && /\/(fonts|img)\/|\.(png|svg|ico|webmanifest)$/.test(url.pathname)) return e.respondWith(keepFresh(e, req));
});

// immutable: from the device if there, else fetch once and keep (older versions of the same file go)
async function keep(req) {
  const cache = await caches.open(APP_CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) {
    const url = new URL(req.url);
    for (const k of await cache.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.href !== url.href) cache.delete(k); }
    cache.put(req, res.clone());
  }
  return res;
}
// from the device right away, refreshed in the background
async function keepFresh(e, req) {
  const cache = await caches.open(APP_CACHE);
  const hit = await cache.match(req);
  const update = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
  if (hit) { e.waitUntil(update); return hit; }
  return (await update) || Response.error();
}
// the page: network first; the device copy if the network takes over 3 s or fails
async function pageFirst(req) {
  const cache = await caches.open(APP_CACHE);
  const key = new URL("./", self.registration.scope).href;
  const net = fetch(req).then((res) => { if (res.ok && res.type === "basic") cache.put(key, res.clone()); return res; });
  net.catch(() => {});
  const slow = new Promise((r) => setTimeout(r, 3000)).then(() => cache.match(key));
  try {
    const first = await Promise.race([net, slow]);
    return first || (await net);
  } catch {
    return (await cache.match(key)) || Response.error();
  }
}

async function receive(request) {
  try {
    const data = await request.formData();
    const files = data.getAll("files").filter((f) => f && typeof f !== "string");
    await caches.delete(SHARE_CACHE);
    const cache = await caches.open(SHARE_CACHE);
    await Promise.all(files.map((f, i) => cache.put(new URL(`./shared/${i}`, self.registration.scope).href,
      new Response(f, { headers: { "content-type": f.type || "application/octet-stream", "x-name": encodeURIComponent(f.name || `shared-${i}`) } }))));
  } catch (e) { console.warn("Share failed", e); }
  return Response.redirect(new URL("./#/share", self.registration.scope).href, 303);
}
