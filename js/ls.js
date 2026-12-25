// Lang & Schwarz (ls-tc.de), stonks' main price source (onvista: search and fallback only).
// L&S doesn't allow browser requests,
// so they go through stonks' own relay (worker/ls-proxy.js, address in proxy-config.js). EUR prices
// from the L&S exchange, which trades like gettex (early morning to late evening).
import * as fb from "./firebase.js?v=206";
import { LS_PROXY } from "./proxy-config.js?v=206";

export const lsAvailable = () => Boolean(LS_PROXY);
const IDS_KEY = "stonks-ls-ids-v1"; // ISIN → L&S instrument id, so the search runs once per security
let ids = null;
const loadIds = () => { if (!ids) { try { ids = JSON.parse(localStorage.getItem(IDS_KEY) || "{}"); } catch { ids = {}; } } return ids; };

async function get(path) {
  // the relay checks who's asking: signed in → everything; signed out → only the demo's securities
  const token = await fb.idToken?.().catch(() => null);
  const r = await fetch(`${LS_PROXY.replace(/\/$/, "")}/ls/${path}`, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined);
  if (!r.ok) throw new Error(`L&S HTTP ${r.status}`);
  return r.json();
}

// ISIN → { id, name, category } (null: not traded at L&S)
export async function lsInstrument(isin) {
  const known = loadIds()[isin];
  if (known) return known;
  const hits = await get(`.lstc/instrument/search/main?q=${encodeURIComponent(isin)}&localeId=2`);
  const h = (Array.isArray(hits) ? hits : []).find((x) => x.isin === isin);
  if (!h) return null;
  ids[isin] = { id: h.instrumentId || h.id, name: h.displayname || "", category: h.categorySymbol || "" };
  try { localStorage.setItem(IDS_KEY, JSON.stringify(ids)); } catch {}
  return ids[isin];
}

const series = (d, name) => ((d?.series?.[name]?.data) || []).filter((p) => Array.isArray(p) && p[1] > 0).map(([t, v]) => ({ t, v }));

// days the relay collected (15-minute prices, kept for 40 days; see worker/ls-proxy.js)
async function lsDays(id, days) {
  try { return ((await get(`days?instrumentId=${id}&days=${days}`)).data || []).map(([t, v]) => ({ t, v })); } catch { return []; }
}
const viennaDay = (ms) => new Date(ms).toLocaleDateString("sv-SE", { timeZone: "Europe/Vienna" });

// L&S also trades at weekends, but hardly anything moves: Saturday and Sunday would only add flat
// stretches to a chart, so ranges longer than a day leave them out (the latest price is still added
// by the chart).
const dayName = new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Vienna", weekday: "short" });
const weekdays = (pts) => pts.filter((p) => !/^(Sat|Sun)/.test(dayName.format(p.t)));

// last price per step (ms)
const thin = (pts, step) => { const m = new Map(); for (const p of pts) m.set(Math.floor(p.t / step), p); return [...m.values()]; };

// A chart range from L&S. 1D = today by the minute (the last collected day before trading starts).
// 1W and 1M = every day the relay collected by the quarter hour (1M: every two hours), the other days by
// their close; the chart gives each day the same width, so the two mix without squeezing.
// Longer ranges = daily closes (the last one is today's latest price). from: start of the range (ms).
export async function lsRange(isin, range, from) {
  const ins = await lsInstrument(isin);
  if (!ins) throw new Error(`${isin} not at L&S`);
  const chart = (s) => get(`instrument/chart/dataForInstrument?instrumentId=${ins.id}&marketId=1&quotetype=mid&series=${s}&type=${s === "intraday" ? "mini" : "full"}&localeId=2`);
  if (range === "1D") {
    const today = series(await chart("intraday"), "intraday");
    if (today.length >= 2) return today;
    const last = await lsDays(ins.id, 5);
    const day = last.length ? viennaDay(last[last.length - 1].t) : null;
    return day ? last.filter((p) => viennaDay(p.t) === day) : today;
  }
  const daily = weekdays(series(await chart("history"), "history").filter((p) => p.t >= from));
  if (range !== "1W" && range !== "1M") return daily;
  const [days, today] = await Promise.all([
    lsDays(ins.id, range === "1W" ? 8 : 32).catch(() => []),
    chart("intraday").then((x) => series(x, "intraday")).catch(() => []),
  ]);
  const fine = new Map(); // day → points
  for (const p of thin(weekdays([...days, ...today].filter((p) => p.t >= from)), range === "1W" ? 9e5 : 2 * 36e5)) {
    const d = viennaDay(p.t);
    if (!fine.has(d)) fine.set(d, []);
    fine.get(d).push(p);
  }
  const out = daily.filter((p) => !((fine.get(viennaDay(p.t))?.length ?? 0) >= 3));
  for (const pts of fine.values()) if (pts.length >= 3) out.push(...pts);
  return out.sort((a, b) => a.t - b.t);
}

// the latest price, today's change against yesterday's close (shaped like onvista's lookupIsin)
export async function lsQuote(isin) {
  const ins = await lsInstrument(isin);
  if (!ins) return null;
  const d = await get(`instrument/chart/dataForInstrument?instrumentId=${ins.id}&marketId=1&quotetype=mid&series=intraday,history&type=mini&localeId=2`);
  const pts = [...series(d, "history"), ...series(d, "intraday")].sort((a, b) => a.t - b.t);
  const last = pts[pts.length - 1];
  if (!last) return null;
  const prev = (d.info?.plotlines || []).find((p) => p.id === "previousDay")?.value ?? null;
  const change = prev ? last.v - prev : 0;
  const round = (n, k = 4) => Math.round(n * 10 ** k) / 10 ** k;
  return {
    isin,
    name: ins.name || isin,
    type: ins.category === "ETF" ? "etf" : /STK/.test(ins.category) ? "stock" : "certificate",
    venue: "Lang & Schwarz",
    currency: "EUR",
    price: round(last.v),
    change: round(change),
    changePct: prev ? round((change / prev) * 100, 2) : 0,
    time: new Date(last.t).toISOString(),
    quotes: [],
    source: "ls",
  };
}
