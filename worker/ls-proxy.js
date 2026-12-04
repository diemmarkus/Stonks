// stonks' relay to Lang & Schwarz (ls-tc.de): their price API works fine but doesn't let browsers
// call it (no CORS headers), so the app asks through this tiny Cloudflare Worker instead.
// Only GET requests to ls-tc.de's JSON API, only from the stonks page; answers are cached briefly,
// so many phones asking for the same chart cause one request to L&S. Nothing is stored or logged here.
const ALLOWED = ["https://diemmarkus.github.io", "http://localhost:8765"];
const UPSTREAM = "https://www.ls-tc.de/_rpc/json/";

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "GET" || !url.pathname.startsWith("/ls/")) return new Response("Not found", { status: 404, headers: cors });
    const path = url.pathname.slice(4);
    // only the two calls stonks makes: instrument search and chart data
    if (!/^(\.lstc\/instrument\/search\/main|instrument\/chart\/dataForInstrument)$/.test(path)) return new Response("Not allowed", { status: 403, headers: cors });
    const target = UPSTREAM + path + url.search;
    // intraday data for a minute, history and search for an hour
    const ttl = /series=[^&]*intraday/.test(url.search) ? 60 : 3600;
    const cache = caches.default, key = new Request(target);
    let res = await cache.match(key);
    if (!res) {
      const up = await fetch(target, { headers: { "User-Agent": "Mozilla/5.0 (stonks price relay)", Accept: "application/json" } });
      res = new Response(up.body, up);
      res.headers.set("Cache-Control", `public, max-age=${ttl}`);
      if (up.ok) ctx.waitUntil(cache.put(key, res.clone()));
    }
    res = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  },
};
