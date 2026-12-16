// The universe the landing page ranks. Add or remove tickers freely
// (US-listed symbols — Finnhub's free plan only quotes US markets).

export const STOCKS = [
  ["AAPL", "Apple"], ["MSFT", "Microsoft"], ["NVDA", "NVIDIA"], ["AMZN", "Amazon"],
  ["GOOGL", "Alphabet"], ["META", "Meta Platforms"], ["TSLA", "Tesla"], ["AVGO", "Broadcom"],
  ["BRK.B", "Berkshire Hathaway"], ["JPM", "JPMorgan Chase"], ["V", "Visa"], ["MA", "Mastercard"],
  ["LLY", "Eli Lilly"], ["UNH", "UnitedHealth"], ["JNJ", "Johnson & Johnson"], ["XOM", "Exxon Mobil"],
  ["WMT", "Walmart"], ["COST", "Costco"], ["KO", "Coca-Cola"], ["PEP", "PepsiCo"],
  ["NFLX", "Netflix"], ["AMD", "Advanced Micro Devices"], ["ORCL", "Oracle"], ["CRM", "Salesforce"],
  ["ADBE", "Adobe"], ["INTC", "Intel"], ["DIS", "Walt Disney"], ["BA", "Boeing"],
  ["PLTR", "Palantir"], ["UBER", "Uber"], ["NKE", "Nike"], ["SAP", "SAP"],
  ["ASML", "ASML"], ["NVO", "Novo Nordisk"], ["TSM", "Taiwan Semiconductor"],
];

export const ETFS = [
  ["SPY", "SPDR S&P 500"], ["VOO", "Vanguard S&P 500"], ["QQQ", "Invesco QQQ (Nasdaq-100)"],
  ["VTI", "Vanguard Total Stock Market"], ["VT", "Vanguard Total World Stock"], ["IWM", "iShares Russell 2000"],
  ["DIA", "SPDR Dow Jones Industrial"], ["VEA", "Vanguard Developed Markets"], ["VWO", "Vanguard Emerging Markets"],
  ["EFA", "iShares MSCI EAFE"], ["EWG", "iShares MSCI Germany"], ["VGK", "Vanguard FTSE Europe"],
  ["GLD", "SPDR Gold Shares"], ["SLV", "iShares Silver Trust"], ["TLT", "iShares 20+ Yr Treasury"],
  ["XLK", "Technology Select Sector"], ["XLF", "Financial Select Sector"], ["XLE", "Energy Select Sector"],
  ["XLV", "Health Care Select Sector"], ["SMH", "VanEck Semiconductor"], ["ARKK", "ARK Innovation"],
  ["SCHD", "Schwab US Dividend Equity"], ["ICLN", "iShares Global Clean Energy"], ["IBIT", "iShares Bitcoin Trust"],
];

// ISINs for finding each ticker at Lang & Schwarz (their name search misses abbreviated names like
// "ADVANCED MIC.DEV."; the ISIN search doesn't). A ticker missing here falls back to the name search.
// XOM, TLT, SCHD, ICLN and IBIT aren't traded at L&S (Dec 2026), so they keep only 1D.
export const ISINS = {
  AAPL: "US0378331005", MSFT: "US5949181045", NVDA: "US67066G1040", AMZN: "US0231351067",
  GOOGL: "US02079K1079", META: "US30303M1027", TSLA: "US88160R1014", AVGO: "US11135F1012",
  "BRK.B": "US0846701086", JPM: "US46625H1005", V: "US92826C8394", MA: "US57636Q1040",
  JNJ: "US4781601046", WMT: "US9311421039", AMD: "US0079031078", DIS: "US2546871060",
  NVO: "US6701002056", TSM: "US8740391003",
  SPY: "US78462F1030", VOO: "US9229083632", QQQ: "US46090E1038", VTI: "US9229087690",
  VT: "US9220427424", IWM: "US4642876555", DIA: "US78467X1090", VEA: "US9219438580",
  VWO: "US9220428588", EFA: "US4642874659", EWG: "US4642868065", VGK: "US9220428745",
  GLD: "US78463V1070", XLK: "US81369Y8030", XLF: "US81369Y6059", XLE: "US81369Y5069",
  XLV: "US81369Y2090", SMH: "US92189F6768", ARKK: "US00214Q1040",
};
