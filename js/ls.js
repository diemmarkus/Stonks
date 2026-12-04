// Lang & Schwarz (ls-tc.de) as the backup price source: when onvista refuses ("too many requests")
// or doesn't answer, prices and charts come from L&S instead. L&S doesn't allow browser requests,
// so they go through stonks' own relay (worker/ls-proxy.js, address in proxy-config.js). EUR prices
// from the L&S exchange, which trades like gettex (early morning to late evening).
import { LS_PROXY } from "./proxy-config.js?v=196";

export const lsAvailable = () => Boolean(LS_PROXY);
const IDS_KEY = "stonks-ls-ids-v1"; // ISIN → L&S instrument id, so the search runs once per security
let ids = null;
const loadIds = () => { if (!ids) { try { ids = JSON.parse(localStorage.getItem(IDS_KEY) || "{}"); } catch { ids = {}; } } return ids; };

async function get(path) {
  const r = await fetch(`${LS_PROXY.replace(/\/$/, "")}/ls/${path}`);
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

// last price per 15 minutes (the step the relay collects in)
const thin15 = (pts) => { const m = new Map(); for (const p of pts) m.set(Math.floor(p.t / 9e5), p); return [...m.values()]; };

// A chart range from L&S. The chart spaces points evenly, so one chart never mixes steps (a day of
// minutes next to daily closes would squeeze the whole month into a sliver):
// 1D = today by the minute (the last collected day before trading starts);
// 1W = 15-minute steps once the relay has collected every day of the week, daily closes until then;
// longer ranges = daily closes (the last one is today's latest price). from: start of the range (ms).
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
  const daily = series(await chart("history"), "history").filter((p) => p.t >= from);
  if (range !== "1W") return daily;
  const [days, today] = await Promise.all([lsDays(ins.id, 8), chart("intraday").then((x) => series(x, "intraday")).catch(() => [])]);
  const fine = thin15([...days, ...today].filter((p) => p.t >= from)).sort((a, b) => a.t - b.t);
  const covered = new Set(fine.map((p) => viennaDay(p.t)));
  const all = daily.every((p) => covered.has(viennaDay(p.t)));
  return all && fine.length > daily.length ? fine : daily;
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
