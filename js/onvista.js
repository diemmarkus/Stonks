// ISIN → name, type, chart ticker and the latest EUR quote (Xetra preferred), from onvista.
// Shared by the browser (instant prices for newly added ISINs) and scripts/update-prices.mjs.
// onvista's API allows cross-origin requests, so the browser can call it directly.

// onvista limits how many requests one connection may make in a burst (HTTP 429 "TOO_MANY_REQUESTS").
// Every onvista request in the app goes through here: at most 2 at a time, spaced out, and a 429
// pauses the whole queue for a while (growing) and is then retried, instead of failing at once.
// What you're looking at goes first: a chart you open jumps the queue; background work (the map,
// month by month) waits (opts.background). A request that hangs is given up after 15 s so it can't
// block the queue.
const OV_MAX = 2;   // requests in flight at once
const OV_GAP = 150; // ms between two request starts
let ovActive = 0, ovNextAt = 0, ovPauseUntil = 0, ovPause = 0;
// When onvista keeps refusing (3 refusals in a row) it's left alone for a minute: requests answer
// "busy" at once, so the app switches to Lang & Schwarz right away instead of waiting for retries.
let ovRefusals = 0, ovRestUntil = 0;
export const ovResting = () => Date.now() < ovRestUntil;
const busy = () => new Response('{"ERROR":"TOO_MANY_REQUESTS"}', { status: 429, headers: { "content-type": "application/json" } });
const ovWaiting = []; // [{ go, background }]
const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
export async function ovFetch(url, opts = {}) {
  const { background, ...fetchOpts } = opts;
  if (ovResting()) return busy();
  if (ovActive >= OV_MAX) await new Promise((go) => (background ? ovWaiting.push({ go, background }) : ovWaiting.unshift({ go, background })));
  ovActive++;
  try {
    for (let attempt = 0; ; attempt++) {
      // one pace for all: after a 429 everything pauses (1 s, 2 s, 4 s, then 8 s), not just this request
      if (ovResting()) return busy();
      const wait = Math.max(ovPauseUntil, ovNextAt) - Date.now();
      if (wait > 0) await sleep(wait);
      ovNextAt = Date.now() + OV_GAP;
      const ctl = typeof AbortController === "function" ? new AbortController() : null;
      const timer = ctl && setTimeout(() => ctl.abort(), 15000);
      let r;
      try { r = await fetch(url, ctl ? { ...fetchOpts, signal: ctl.signal } : fetchOpts); }
      finally { clearTimeout(timer); }
      if (r.status !== 429) { ovPause = 0; ovRefusals = 0; return r; }
      if (++ovRefusals >= 3) { ovRestUntil = Date.now() + 60000; ovRefusals = 0; ovPause = 0; return r; }
      ovPause = Math.min(8000, ovPause ? ovPause * 2 : 1000);
      ovPauseUntil = Date.now() + ovPause + Math.random() * 300;
      if (attempt >= 3) return r;
    }
  } finally {
    ovActive--;
    ovWaiting.shift()?.go();
  }
}

function pickQuote(obj) {
  // Walk the snapshot and collect everything that looks like a EUR quote.
  const seen = new Set();
  const stack = [obj];
  const found = [];
  while (stack.length) {
    const o = stack.pop();
    if (!o || typeof o !== "object" || seen.has(o)) continue;
    seen.add(o);
    if (typeof o.last === "number" && (o.isoCurrency === "EUR" || o.unitType === "EUR" || o.currency === "EUR" || !o.isoCurrency)) found.push(o);
    for (const v of Object.values(o)) if (v && typeof v === "object") stack.push(v);
  }
  // Prefer gettex (trades 8–22h; flatex values your depot with its prices), then Xetra,
  // then Tradegate, then anything with a previous close.
  const rank = (q) => {
    const m = `${q.market?.name || ""} ${q.market?.codeMarket || ""}`.toLowerCase();
    return m.includes("gettex") ? 0 : m.includes("xetra") ? 1 : m.includes("tradegate") ? 2 : q.previousLast != null ? 3 : 4;
  };
  return found.sort((a, b) => rank(a) - rank(b))[0] || null;
}

const round = (n, d = 4) => Math.round(n * 10 ** d) / 10 ** d;

// known: { kind, name } from an earlier lookup → straight to the snapshot (one request instead of two)
export async function lookupIsin(isin, fetchOpts = {}, known = null) {
  if (known?.kind) {
    try {
      const fast = await snapshotQuote(isin, known.kind, fetchOpts);
      if (fast) return toQuote(isin, fast.q, fast.snap, known.kind, { name: known.name, symbol: fast.snap.instrument?.symbol, entityType: fast.snap.instrument?.entityType });
    } catch {}
  }
  const s = await ovFetch(`https://api.onvista.de/api/v1/instruments/search/facet?searchValue=${isin}`, fetchOpts);
  if (!s.ok) throw new Error(`onvista search HTTP ${s.status}`);
  const body = await s.json();
  const hits = (body.facets || []).flatMap((f) => f.results || []);
  // ETCs and some other products aren't in the search index, so without a hit we just try the endpoints.
  const hit = hits.find((h) => h.isin === isin) || hits[0] || {};
  const byType = { STOCK: "stocks", FUND: "funds", ETF: "funds", BOND: "bonds", DERIVATIVE: "derivatives" };
  const first = byType[hit.entityType] || "stocks";
  const kinds = [first, ...["funds", "stocks", "derivatives", "bonds"].filter((k) => k !== first)];
  let q = null, instrument = null, snapUsed = null, kindUsed = null;
  for (const kind of kinds) {
    const got = await snapshotQuote(isin, kind, fetchOpts);
    if (!got) continue;
    ({ q, snap: snapUsed } = got);
    instrument = snapUsed.instrument || null;
    kindUsed = kind;
    if (q) break;
  }
  if (!q) return null;
  return toQuote(isin, q, snapUsed, kindUsed, { name: hit.name || instrument?.name, symbol: hit.symbol || instrument?.symbol, entityType: hit.entityType || instrument?.entityType });
}

async function snapshotQuote(isin, kind, fetchOpts) {
  const r = await ovFetch(`https://api.onvista.de/api/v1/${kind}/ISIN:${isin}/snapshot`, fetchOpts);
  if (r.status === 429) throw new Error("onvista busy");
  if (!r.ok) return null;
  const snap = await r.json();
  return { q: pickQuote(snap), snap };
}

function toQuote(isin, q, snapUsed, kind, info) {
  if (!q) return null;
  const price = q.last;
  const prevClose = q.previousLast ?? (q.performance != null ? price - q.performance : null);
  const change = q.performance ?? (prevClose != null ? price - prevClose : 0);
  const changePct = q.performancePct ?? (prevClose ? (change / prevClose) * 100 : 0);
  const venue = q.market?.name || "onvista";
  const symbol = info.symbol;
  const tv = symbol && /xetra|tradegate|gettex/i.test(venue) ? `XETR:${symbol}` : "";
  const entityType = info.entityType || "";
  return {
    isin,
    kind, // where onvista keeps it (stocks / funds / derivatives / bonds): next time no search needed
    // for charts: instrument + default exchange, so a chart needs no search / snapshot of its own
    ov: snapUsed?.instrument?.entityValue ? { type: snapUsed.instrument.entityType, id: snapUsed.instrument.entityValue, notation: q.market?.idNotation || null } : null,
    name: info.name || isin,
    // ETCs/ETNs (e.g. physical gold) are certificates in onvista's DERIVATIVE category
    type: /DERIVATIVE|CERTIFICATE/.test(entityType) ? "certificate" : /FUND|ETF/.test(entityType) ? "etf" : "stock",
    tv,
    venue,
    currency: "EUR",
    price: round(price),
    change: round(change),
    changePct: round(changePct, 2),
    time: q.datetimeLast || null, // when that price traded (the chart's last point)
    quotes: venueQuotes(snapUsed),
  };
}

// Every EUR exchange with a price, so you can value a position like your broker does.
function venueQuotes(snap) {
  const out = [];
  const seen = new Set();
  for (const v of snap?.quoteList?.list || []) {
    const name = v.market?.name;
    if (!name || v.isoCurrency !== "EUR" || typeof v.last !== "number" || seen.has(name)) continue;
    seen.add(name);
    const prev = typeof v.previousLast === "number" ? v.previousLast : null;
    out.push({
      venue: name,
      price: round(v.last),
      change: prev != null ? round(v.last - prev) : 0,
      changePct: prev ? round(((v.last - prev) / prev) * 100, 2) : 0,
      notation: v.market.idNotation || null,
      time: v.datetimeLast || null,
    });
  }
  return out;
}

// Search by name, ticker or WKN → [{ isin, name, type, symbol }] (stocks, ETFs/funds, certificates).
export async function searchInstruments(text, fetchOpts = {}) {
  const r = await ovFetch(`https://api.onvista.de/api/v1/instruments/search/facet?searchValue=${encodeURIComponent(text)}`, fetchOpts);
  if (!r.ok) throw new Error(`onvista search HTTP ${r.status}`);
  const body = await r.json();
  const out = [];
  const seen = new Set();
  for (const facet of body.facets || []) {
    if (!["STOCK", "FUND", "ETF", "DERIVATIVE"].includes(facet.type)) continue;
    for (const h of facet.results || []) {
      if (!h.isin || seen.has(h.isin)) continue;
      seen.add(h.isin);
      const t = h.entityType || facet.type;
      out.push({ isin: h.isin, name: h.name || h.isin, symbol: h.symbol || "", type: /DERIVATIVE/.test(t) ? "certificate" : /FUND|ETF/.test(t) ? "etf" : "stock" });
    }
  }
  return out;
}
