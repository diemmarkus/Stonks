// stonks' relay to Lang & Schwarz (ls-tc.de): their price API works fine but doesn't let browsers
// call it (no CORS headers), so the app asks through this small Cloudflare Worker instead.
// Only GET requests to two ls-tc.de JSON calls (search, chart data), only from the stonks page;
// answers are cached briefly, so many phones asking for the same chart cause one request to L&S.
//
// It also keeps L&S's minute prices day by day, because L&S itself only has today's: every chart
// request marks its instrument as "seen" (for 40 days, no user data), and after trading ends each
// day (cron; L&S trades at weekends too) the relay saves the day's prices of every seen instrument, thinned to 15 minutes,
// for a year (about 1.6 kB per security and day). /ls/days?instrumentId=…&days=N returns them, so 1W and 1M charts keep their detail.
// Storage: Cloudflare KV namespace bound as INTRADAY (stonks-intraday). Prices only, nothing personal.
// Who may ask: signed-in stonks users (a Firebase ID token for project stonks-6ec1f, checked here
// against Google's public keys) get everything. Without one, only the demo portfolio's securities
// (public sample data), so the relay is neither a free price feed nor tells anyone which securities
// stonks' users look at.
const PROJECT = "stonks-6ec1f";
const DEMO_ISINS = ["AT0000743059", "IE00B4L5Y983", "IE00BK5BQT80", "US0378331005", "US5949181045", "US67066G1040", "US88160R1014"];
const DEMO_IDS = ["47936", "44039", "1045625", "41780", "42026", "43763", "41933"]; // their L&S numbers
const JWKS = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let keys = null, keysUntil = 0;
async function googleKeys() {
  if (keys && Date.now() < keysUntil) return keys;
  const r = await fetch(JWKS, { cf: { cacheTtl: 3600 } });
  const age = Number((r.headers.get("cache-control") || "").match(/max-age=(\d+)/)?.[1] || 3600);
  keys = (await r.json()).keys;
  keysUntil = Date.now() + Math.min(age, 6 * 3600) * 1000;
  return keys;
}
const b64 = (s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(s.length / 4) * 4, "=")), (c) => c.charCodeAt(0));
async function signedIn(req) {
  const m = (req.headers.get("Authorization") || "").match(/^Bearer ([\w-]+)\.([\w-]+)\.([\w-]+)$/);
  if (!m) return false;
  try {
    const head = JSON.parse(new TextDecoder().decode(b64(m[1])));
    const body = JSON.parse(new TextDecoder().decode(b64(m[2])));
    const now = Date.now() / 1000;
    if (head.alg !== "RS256" || body.aud !== PROJECT || body.iss !== `https://securetoken.google.com/${PROJECT}`) return false;
    if (!(body.exp > now) || !(body.iat < now + 300) || !body.sub) return false;
    const jwk = (await googleKeys()).find((k) => k.kid === head.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    return await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64(m[3]), new TextEncoder().encode(`${m[1]}.${m[2]}`));
  } catch { return false; }
}

const ALLOWED = ["https://diemmarkus.github.io", "http://localhost:8765"];
const UPSTREAM = "https://www.ls-tc.de/_rpc/json/";
const SEEN_TTL = 40 * 86400, DAY_TTL = 366 * 86400, STEP = 15 * 60e3;
const UA = { "User-Agent": "Mozilla/5.0 (stonks price relay)", Accept: "application/json" };

const json = (body, cors, ttl = 60) =>
  new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "Cache-Control": `public, max-age=${ttl}`, ...cors } });

// a day in Vienna time ("YYYY-MM-DD"), the exchange's day
const dayFormat = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Vienna" });
const viennaDay = (ms) => dayFormat.format(ms);

// minute prices → last price of every 15 minutes
function thin15(data) {
  const out = new Map();
  for (const [t, v] of data) if (v > 0) out.set(Math.floor(t / STEP) * STEP, [t, v]);
  return [...out.values()].sort((a, b) => a[0] - b[0]);
}

// The last 32 days of an instrument in one record ("recent2:<id>" → { at, data }), so a 1W or 1M chart
// costs one storage read instead of one per day. Built from the single days on the first request and
// topped up with the new days on the first request of each later day (the nightly job stays as light
// as it was: the free plan gives it little computing time).
const DAY = 86400e3, RECENT_DAYS = 32;
async function recentDays(env, id, ctx) {
  const now = Date.now(), since = now - RECENT_DAYS * DAY, name = `recent2:${id}`;
  const kept = await env.INTRADAY.get(name, "json");
  if (kept && viennaDay(kept.at) === viennaDay(now)) return kept.data;
  let keys;
  if (kept && now - kept.at < 10 * DAY) {
    // only the days since (a day's record can carry the next day's date when trading ends at midnight)
    const days = new Set();
    for (let t = kept.at; t < now + 2 * DAY; t += DAY / 2) days.add(viennaDay(t));
    keys = [...days].map((d) => `day:${id}:${d}`);
  } else keys = (await env.INTRADAY.list({ prefix: `day:${id}:` })).keys.map((k) => k.name).filter((k) => k.slice(-10) >= viennaDay(since));
  const parts = (await Promise.all(keys.map((k) => env.INTRADAY.get(k, "json")))).filter(Array.isArray).flat();
  const data = [...new Map([...(kept?.data || []), ...parts].map((p) => [p[0], p])).values()].filter((p) => p[0] >= since).sort((x, y) => x[0] - y[0]);
  ctx.waitUntil(env.INTRADAY.put(name, JSON.stringify({ at: now, data }), { expirationTtl: 40 * 86400 }).catch(() => {}));
  return data;
}

async function saveToday(env) {
  if (!env.INTRADAY) return;
  const ids = [];
  let cursor;
  do {
    const page = await env.INTRADAY.list({ prefix: "seen:", cursor });
    ids.push(...page.keys.map((k) => k.name.slice(5)));
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  for (const id of ids) {
    try {
      const r = await fetch(`${UPSTREAM}instrument/chart/dataForInstrument?instrumentId=${id}&marketId=1&quotetype=mid&series=intraday&type=mini&localeId=2`, { headers: UA });
      if (!r.ok) continue;
      const data = (await r.json())?.series?.intraday?.data || [];
      const pts = thin15(data);
      if (!pts.length) continue;
      await env.INTRADAY.put(`day:${id}:${viennaDay(pts[pts.length - 1][0])}`, JSON.stringify(pts), { expirationTtl: DAY_TTL });
    } catch {}
  }
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    const cors = {
      "Access-Control-Allow-Origin": ALLOWED.includes(origin) ? origin : ALLOWED[0],
      "Access-Control-Allow-Methods": "GET, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization",
      "Access-Control-Max-Age": "86400",
      Vary: "Origin",
    };
    if (req.method === "OPTIONS") return new Response(null, { headers: cors });
    if (req.method !== "GET" || !url.pathname.startsWith("/ls/")) return new Response("Not found", { status: 404, headers: cors });
    const path = url.pathname.slice(4);
    const id = (url.searchParams.get("instrumentId") || "").replace(/\D/g, "");
    const member = await signedIn(req);
    if (!member) {
      const q = (url.searchParams.get("q") || "").trim().toUpperCase();
      const demo = path.endsWith("search/main") ? DEMO_ISINS.includes(q) : DEMO_IDS.includes(id);
      if (!demo) return new Response("Sign in to stonks", { status: 401, headers: cors });
    }

    // the collected days of an instrument: { data: [[t, price], …] } (15-minute steps, oldest first)
    if (path === "days") {
      if (!id || !env.INTRADAY) return json({ data: [] }, cors);
      const days = Math.min(31, Math.max(1, Number(url.searchParams.get("days")) || 7));
      const since = Date.parse(viennaDay(Date.now() - days * DAY)) - 2 * 36e5; // that day's start in Vienna, or an hour before
      return json({ data: (await recentDays(env, id, ctx)).filter((p) => p[0] >= since) }, cors, 600);
    }

    // only the two calls stonks makes: instrument search and chart data
    if (!/^(\.lstc\/instrument\/search\/main|instrument\/chart\/dataForInstrument)$/.test(path)) return new Response("Not allowed", { status: 403, headers: cors });
    // remember the instrument for the daily collection (one write per instrument and day at most)
    if (id && env.INTRADAY) ctx.waitUntil(env.INTRADAY.get(`seen:${id}`).then((v) => (Number(v) > Date.now() - 86400e3 ? null : env.INTRADAY.put(`seen:${id}`, String(Date.now()), { expirationTtl: SEEN_TTL }))).catch(() => {}));
    const target = UPSTREAM + path + url.search;
    // intraday data for a minute, history and search for an hour
    const ttl = /series=[^&]*intraday/.test(url.search) ? 60 : 3600;
    const cache = caches.default, key = new Request(target);
    let res = await cache.match(key);
    if (!res) {
      // caches.default does nothing on *.workers.dev addresses, so the hourly answers are also kept by
      // Cloudflare's fetch cache (only good ones: an error is never kept)
      const keep = ttl === 3600 ? { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": ttl, "300-599": 0 } } } : {};
      const up = await fetch(target, { headers: UA, ...keep });
      res = new Response(up.body, up);
      res.headers.delete("Set-Cookie"); // an answer with a cookie is never cached
      res.headers.set("Cache-Control", `public, max-age=${ttl}`);
      if (up.ok) ctx.waitUntil(cache.put(key, res.clone()));
    }
    res = new Response(res.body, res);
    for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
    return res;
  },

  // after trading ends (L&S: until 23:00 Vienna), Monday to Friday
  async scheduled(event, env, ctx) {
    ctx.waitUntil(saveToday(env));
  },
};
