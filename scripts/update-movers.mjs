// Fetches daily quotes for the watchlist from Finnhub and writes data/movers.json.
// Run by .github/workflows/update-movers.yml — the API key stays in GitHub Secrets
// and never reaches the browser.
//
//   FINNHUB_API_KEY=xxx node scripts/update-movers.mjs
//   node scripts/update-movers.mjs --sample      (writes made-up demo data)

import { writeFile, mkdir } from "node:fs/promises";
import { STOCKS, ETFS, ISINS } from "./watchlist.mjs";

const OUT = new URL("../data/movers.json", import.meta.url);
const TOP_N = 3;
const sample = process.argv.includes("--sample");
const key = process.env.FINNHUB_API_KEY;

if (!sample && !key) {
  console.error("FINNHUB_API_KEY is not set");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const round = (n, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

async function quote(symbol) {
  const url = `https://finnhub.io/api/v1/quote?symbol=${encodeURIComponent(symbol)}&token=${key}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    const res = await fetch(url);
    if (res.status === 429) { await sleep(5000 * attempt); continue; }
    if (!res.ok) throw new Error(`${symbol}: HTTP ${res.status}`);
    const q = await res.json(); // { c: current, d: change, dp: change %, pc: previous close, t: unix time }
    if (!q || !q.c || q.dp == null) return null;
    return { price: q.c, change: q.d, changePct: q.dp, time: q.t };
  }
  throw new Error(`${symbol}: rate limited`);
}

function fakeQuote() {
  const price = 20 + Math.random() * 600;
  const changePct = (Math.random() - 0.5) * 2 * (1 + Math.random() * 4);
  return { price, change: (price * changePct) / 100, changePct, time: Math.floor(Date.now() / 1000) };
}

async function collect(list, kind) {
  const out = [];
  for (const [symbol, name] of list) {
    try {
      const q = sample ? fakeQuote() : await quote(symbol);
      if (q) out.push({ symbol, name, kind, price: round(q.price), change: round(q.change), changePct: round(q.changePct), time: q.time });
      else console.warn(`no data for ${symbol}`);
    } catch (e) {
      console.warn(String(e.message || e));
    }
    if (!sample) await sleep(1100); // free plan: 60 calls/minute
  }
  return out;
}

// --- longer ranges (1W … All) from Lang & Schwarz's daily history (see addPerformance) -------------
const RANGES = { "1W": { days: 7 }, "1M": { months: 1 }, "6M": { months: 6 }, "1Y": { years: 1 }, "5Y": { years: 5 } };
// a source that answers bursts with 429 "TOO_MANY_REQUESTS" (GitHub's runners share IPs): wait and retry
const getJson = async (url) => {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(url);
    if (r.status === 429 && attempt < 4) { await new Promise((ok) => setTimeout(ok, 1500 * 2 ** attempt)); continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json();
  }
};



// Since 4 Dec 2026 onvista no longer serves price history to other apps: the 1W … All changes come
// from Lang & Schwarz (ls-tc.de), in euros (so a US stock's change includes the euro/dollar move).
// The L&S instrument per ticker is found by name once and cached (lsSources).
const LS = "https://www.ls-tc.de/_rpc/json/";
async function lsSource(symbol, name) {
  const isin = ISINS[symbol];
  if (isin) {
    const hits = await getJson(`${LS}.lstc/instrument/search/main?q=${isin}&localeId=2`).catch(() => []);
    const hit = (Array.isArray(hits) ? hits : []).find((h) => h.isin === isin);
    if (hit) return { id: hit.instrumentId || hit.id, isin };
  }
  const first = (s) => (s || "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").trim().split(/\s+/)[0] || "";
  for (const q of [name, symbol]) {
    if (!q) continue;
    const hits = await getJson(`${LS}.lstc/instrument/search/main?q=${encodeURIComponent(q)}&localeId=2`).catch(() => []);
    const us = (Array.isArray(hits) ? hits : []).filter((h) => /^US/.test(h.isin || "") && /STK|ETF/.test(h.categorySymbol || ""));
    const hit = us.find((h) => first(h.displayname) === first(name)) || (q === symbol ? null : us[0]);
    if (hit) return { id: hit.instrumentId || hit.id, isin: hit.isin };
  }
  return null;
}
async function lsPerformance(src) {
  const d = await getJson(`${LS}instrument/chart/dataForInstrument?instrumentId=${src.id}&marketId=1&quotetype=mid&series=history&type=full&localeId=2`);
  const pts = (d?.series?.history?.data || []).filter((p) => p[1] > 0).map(([t, v]) => ({ t, v }));
  if (pts.length < 2) return null;
  const last = pts[pts.length - 1].v, out = {};
  for (const [r, back] of Object.entries(RANGES)) {
    const at = new Date();
    if (back.days) at.setDate(at.getDate() - back.days);
    if (back.months) at.setMonth(at.getMonth() - back.months);
    if (back.years) at.setFullYear(at.getFullYear() - back.years);
    const before = pts.filter((x) => x.t <= at.getTime()).at(-1);
    if (before && at.getTime() - before.t < 10 * 864e5) out[r] = round((last / before.v - 1) * 100);
  }
  out.All = round((last / pts[0].v - 1) * 100); // since L&S's first price
  return out;
}
async function addPerformance(items, cache) {
  let found = 0;
  for (const q of items) {
    try {
      let src = cache[q.symbol];
      if (!src) { src = await lsSource(q.symbol, q.name); if (src) cache[q.symbol] = src; }
      if (!src) continue;
      const perf = await lsPerformance(src);
      if (perf) { q.perf = perf; found++; }
    } catch (e) { console.warn(`${q.symbol}: history ${e.message}`); }
  }
  console.log(`Longer ranges for ${found} of ${items.length}`);
}

function rank(items) {
  const sorted = [...items].sort((a, b) => b.changePct - a.changePct);
  const strip = ({ symbol, name, price, change, changePct }) => ({ symbol, name, price, change, changePct });
  return {
    gainers: sorted.filter((i) => i.changePct > 0).slice(0, TOP_N).map(strip),
    losers: sorted.filter((i) => i.changePct < 0).reverse().slice(0, TOP_N).map(strip),
  };
}


const stocks = await collect(STOCKS, "stock");
const etfs = await collect(ETFS, "etf");

const known = new Set([...STOCKS, ...ETFS].map(([s]) => s));
const extra = []; // no public list of held tickers anymore
const tracked = [];
for (const [symbol, name, kind] of extra) tracked.push(...(await collect([[symbol, name]], kind)));
if (extra.length) console.log(`Tracked symbols: ${extra.length} requested, ${tracked.length} priced`);

// Analyst ratings now come from scripts/update-analysts.mjs (all S&P 500 companies, daily).
let previous = {};
try { previous = JSON.parse(await (await import("node:fs/promises")).readFile(OUT, "utf8")); } catch {}

const sources = { ...(previous.lsSources || {}) };
if (!sample) await addPerformance([...stocks, ...etfs], sources);

if (stocks.length + etfs.length < 10) {
  console.error("Too few quotes received — keeping the previous file.");
  process.exit(1);
}

const latest = Math.max(...[...stocks, ...etfs].map((q) => q.time || 0));
const data = {
  updatedAt: new Date().toISOString(),
  marketTime: latest ? new Date(latest * 1000).toISOString() : null,
  source: sample ? "sample" : "Finnhub",
  sample,
  stocks: rank(stocks),
  etfs: rank(etfs),
  quotes: [...stocks, ...etfs].map(({ symbol, name, kind, price, change, changePct, perf }) => ({ symbol, name, kind, price, change, changePct, ...(perf ? { perf } : {}) })),
  lsSources: sources, // Lang & Schwarz instrument per ticker (for the 1W … All changes)
  tracked: tracked.map(({ symbol, name, kind, price, change, changePct }) => ({ symbol, name, kind, price, change, changePct })),
};

if (!sample && JSON.stringify([previous.quotes, previous.tracked]) === JSON.stringify([data.quotes, data.tracked])) {
  console.log("Quotes unchanged, leaving movers.json as is.");
  process.exit(0);
}
await mkdir(new URL("../data/", import.meta.url), { recursive: true });
await writeFile(OUT, JSON.stringify(data, null, 2) + "\n");
console.log(`Wrote ${data.quotes.length} quotes · stocks ↑${data.stocks.gainers.map((g) => g.symbol)} ↓${data.stocks.losers.map((g) => g.symbol)} · etfs ↑${data.etfs.gainers.map((g) => g.symbol)} ↓${data.etfs.losers.map((g) => g.symbol)}`);
