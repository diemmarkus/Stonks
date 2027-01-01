# stonks design guidelines

How stonks looks, reads and behaves. Brand assets (logo, icons, exact palette table) live in
[`brand.md`](brand.md); this file is about using them. When the two disagree, the CSS custom
properties in `css/style.css` are the source of truth. Update this file when a change sets a new rule.

## Principles

1. **Your numbers, not ours.** stonks shows what you own and what moved. No tips, no hype, no
   trading. Copy is plain and down to earth ("See what moved today and what your stocks, ETFs and
   crypto are worth — no trading, no tips, just your numbers.").
2. **Calm by default, detail on tap.** Lists show the top and bottom 3, then "N more in between".
   Sources, disclaimers and explanations sit behind an ⓘ button. Charts, donuts and details unfold
   inline under what you tapped.
3. **Colour means something.** Mint is up, rose is down, everywhere. Pink and cyan are the brand.
   Nothing decorative uses the gain/loss colours.
4. **Phone first.** Designed for a phone held upright, then widened for desktop. Every change gets
   checked at ~390 px wide.
5. **Less chrome.** No hint text next to headings unless it adds information, no separators that
   don't separate, no captions that repeat what's on screen.

## Colour

Dark by default, on a plum-black base, plus a light theme (see **Light theme** below).

| Role | Token | Hex | Rules |
|---|---|---|---|
| Page | `--bg` | `#151117` | Page background; text on pink and cyan buttons (`--on-accent`) |
| Surface | `--bg-2` | `#201A23` | Cards, tiles, sheets, tab bar |
| Line | `--line` | `#352B39` | Card borders, dividers, empty bar tracks |
| Text | `--ink` / `--ink-2` / `--ink-3` | `#FFF4F8` / `#CDB7C5` / `#A894A3` | Primary / secondary / labels, hints and timestamps |
| Brand | `--accent` | `#FF2E88` | Primary buttons, the "+" tab, focus rings, the open position's title, caret, checkboxes |
| Second | `--accent-2` | `#3CCBF4` | Text selection, "← All positions" style links, the buy-list rule, stock tag |
| Gain | `--up` (+ `--up-dim`) | `#2EE6A6` | Anything that went up |
| Loss | `--down` (+ `--down-dim`) | `#FF4D6A` | Anything that went down; destructive actions |
| Warning | `--warn` | `#FFC861` | Stale prices only |
| Open item | `--open-bg` | ink at 5 % | Background of an unfolded row and its chart |

**Gains and losses**
- Always mint / rose, and always with a sign: `+€44.83`, `−€15.66`, `+0.26%` (proper minus `−`).
  Arrows ▲ ▼ where a sign alone isn't enough (e.g. the Latest feed).
- Pills: text in the colour on its `-dim` tint (`.pill.up` / `.pill.down`).
- Charts colour their line and fill by the move of the shown range (mint if up, rose if down).
- The hero headline is the one playful use: "Sometimes **up.** A number of **downs.**"

**Categories** (asset classes, donut slices) use brand colours, never mint or rose:
ETFs `--accent`, stocks `--accent-2`, certificates `#8F72F0`, crypto `#BA8400`.
Donut slices in order: `#FF2E88`, `#3CCBF4`, `#9B7BFF`, `#F5B700`, `#FFA3CF`, `#2F6FE0`; "Other" in `--ink-3`.

**Contrast**: body text and labels ≥ 4.5:1 on `--bg-2`. Check new colours before using them for text.

**Light theme**
- The app follows the system setting; You → Theme (System / Light / Dark) overrides it, stored in `stonks-theme`.
  `html[data-theme]` holds the override; an inline head script sets it before first paint, and the
  `theme-color` meta follows (`#F7F2F5` light, `#151117` dark).
- Never hard-code a colour in CSS: use tokens, and `color-mix(in srgb, var(--token) N%, transparent)` for tints.
  JS that draws colours (charts) reads tokens at draw time; theme changes re-render the view.
- Light tokens: page `#F7F2F5`, surface `#FFFFFF`, line `#EADFE6`, ink `#1A1220` / `#5A4A57` / `#75626F`,
  gain `#08865C`, loss `#D02A49`, warning `#A86A00`, second `#0B7FA8`.
- Pink stays `#FF2E88` for fills; pink *text* uses `--accent-text` (`#C2105F` in light) for contrast.
  Category text uses `--crypto-ink` / `--certs-ink`. Selection uses `--sel-bg` / `--sel-ink`.

## Type

| Use | Font | Style |
|---|---|---|
| Wordmark, page titles, hero numbers, headline | Manrope (`--display`) | Light 300 when big (titles 36–52 px, total value 50–84 px), Regular 400 when small; tight tracking (−0.03 em); never italic |
| UI and body | Inter Tight (`--sans`) | 400 body, 500–600 labels and names |
| Numbers, prices, %, dates, hints | JetBrains Mono (`--mono`) | Tabular; 11–14 px in lists |
| Card titles | Inter Tight 600, 13 px | UPPERCASE, +0.08 em tracking |

All fonts are self-hosted in `fonts/` (no Google requests). Cents render smaller than the euros
in big totals (`€28,413.15`).

## Layout

- Content column: `min(960px, 100% − 40px)` (`--page-max`); cards stack with 14 px gaps, two columns from 900 px.
- **Cards**: `--bg-2`, 1 px `--line` border, radius 14 px, padding 18 px (8 px at the bottom when a
  list ends the card). Head: title left, optional hint or control right.
- **Portfolio on a phone in portrait** runs edge to edge: no side borders or corners, 16 px inside.
- **Unfolded items** (rows, positions, allocation classes) and their chart share one `--open-bg`
  block that runs edge to edge across the card; on the last row it reaches the card's bottom edge.
  One thing open at a time.
- On desktop (≥ 900 px) the Overview always shows the value chart under the head, inside the column;
  head tiles and cards share one two-column grid (14 px gaps) and cards in a row are equal height.
- **Charts inside cards** run their line to the card edges; labels, readouts and range buttons keep
  the card padding.
- **Tab bar**: on phones docked to the bottom edge, square corners, frosted glass, filling the area
  under the home indicator; on wider screens a floating pill. The page never scrolls sideways.
- Small notes and the "Prices · <time>" stamp (with a pulsing mint dot) go at the bottom of a page,
  not next to titles.

## Components

- **Buttons**: primary = pink pill with plum text; secondary = outline pill. Icon buttons are round,
  32–36 px, 1 px `--line` outline, thin stroke icons (1.8–1.9 px, round caps).
- **Icons**: inline stroke SVG in `currentColor`. Edit = open square with a pencil; while editing it
  turns into a check mark. No emoji.
- **Delete (edit mode)**: small round rose outline with a rose minus, filling solid only on press.
  Deleting is undoable from the toast.
- **ⓘ info**: 28 px circle icon in the card head; opens a cyan-tinted note inside the card.
- **Fold**: "N more in between ▾" centred between the top 3 and bottom 3; "Show less ▴" folds back.
  Only fold when at least 2 rows would be hidden.
  A position's buys and sales show the newest 3, the rest behind "N earlier ▾" at the end of the
  list (same look); it folds again whenever a position is opened.
- **Your setup legend**: per class swatch, name, value, share of the portfolio, and its all-time
  return in mint/rose with a sign (same rule as Total return: open + realised against everything
  put in); hovering the return shows it in euros.
- **Tiles** (Overview): label, big mono value, optional split lines (Put in / Sold for, Open /
  Realised) under a hairline, aligned across both tiles.
- **Treemap** (Today's map): size = value, colour = the move over the chosen range (rose → surface →
  mint, saturating at ±3 % for 1D, ±6 / 10 / 20 / 30 / 60 / 100 % for 1W / 1M / 6M / 1Y / 5Y / All). Two filters behind a filter button (sliders icon, 32 px, `--ink-3`) at the right of the
  head: tap it to unfold two segmented rows, the range (1D … All, see Time ranges) and the asset class (All,
  ETFs, Certs, Stocks, Crypto; only when there's more than one class). Every visit starts at
  1D · All; anything else puts a pink dot on the button and a mono summary ("1W · ETFs") beside it.
  Over 1W … All the title reads "Your map" and tiles show "…" while history loads,
  "—" where there's none. Labels are measured: shrink, then drop; never a one-letter "O…" stub. Positions under 2 %
  fold into a tappable "Others (n)" tile (≥ 7 % of the area) that zooms in with "← All positions".
- **Month by month** (heatmap, Overview): positions you hold down (by value, 8 then "N more"),
  periods across, each cell coloured by that period's price change (rose → surface → mint). A filter
  button in the head (as on the map) picks the range: 6M and 1Y (default) in months (±10 %), 5Y in quarters (±20 %), All from your first
  buy (months up to 2 years, quarters up to ~6, years beyond); the title follows ("Month by month",
  "Quarter by quarter", "Year by year"). Periods you didn't own the position are dark (`--hm-off`: the page colour, darker than the card; ink at 10 % in light); no price is an empty
  outline. Column heads: month initials with the year over January, Q1–Q4 with the year over Q1, or
  ’17-style years. No numbers in cells: tap one for the readout ("Name · Oct 2026 · +4.2%"); tap a
  name for its chart. Below the grid a −x % … +x % scale until a cell is tapped.
- **Your average on a position's chart** (shown and hidden with your trades, by a tap): a dashed `--ink-3` line (like "invested" on the portfolio
  chart) at your average buy price, stepping on trade days and following the cost setting (moving
  average or FIFO); a gap while you held none. Labelled "avg €166.80" at the right end unless it would
  sit on the high/low labels; scrubbing adds "Your average €…" under the readout.
- **Your trades on charts** (hidden until you tap the chart; the next tap hides them; the choice holds
  for the session): on a position's price chart and the portfolio chart, each dated buy is a
  thin dashed `--accent-2` (cyan) line with a dot on the baseline, each sale the same in `--accent`
  (pink), as in the Latest feed. Scrubbing near one adds "Bought 50 × €166.80" (with the name on the
  portfolio chart) under the readout. Trades outside the shown range aren't drawn.
- **Candlesticks** (price charts): You → Price charts: Line, Hybrid (default: candles for 1D and 1W,
  a line for longer ranges) or Candles everywhere; stored in `stonks-chart-style` unless Hybrid; the portfolio chart stays a line. One candle per 15 min (1D), 2 h (1W), day
  (1M), week (6M, 1Y), month (5Y), quarter or year (All), at most ~90. Body open → close, mint if it
  closed at or above its open, rose if below; a 1 px wick low → high in the same colour. Tap or hover
  a candle: a faint band marks it, the readout shows close, its % and when, with "O · H · L" under it.
- **Year-end donation** (Overview): the add sheet's sentence with one pink pill, "Donate [5 %] of this
  year's gain" (5 % by default, saved with your settings), the amount big in Manrope and `--ink`, and
  "Gain since 1 January" under a hairline in mint/rose. A year that's down shows €0.00 and says so;
  positions without a price now or at the start of the year are left out and counted in a note.
- **Diverging bars** (What moved your money, Since you bought): centre line, mint right, rose left,
  value right-aligned in mono.
- **Segmented choice** (settings): pill track on `--bg`, the chosen option filled `--ink` with plum
  text, `role="radio"`; a one-line `--ink-3` note below says what the choice does.
- **Import** (add sheet, ↑ button): flatex Depotumsätze CSV or PDF confirmations (Wertpapierabrechnung,
  Sammelabrechnung; several files at once), read in the browser with the self-hosted pdf.js in
  `js/vendor/pdfjs`. On Android the installed app is a share target: sharing a PDF to "Stonks" opens
  the same list (via `sw.js`, which caches nothing else). Trades already in stonks are greyed out.
- **Loading a chart**: never wait for everything. The copy on this device shows at once, dimmed
  (`.is-loading`), and the current one replaces it; the portfolio chart also draws what has arrived
  every 2 s, with "N positions still loading" in the credit line. No redraw while a finger is on it.
- **Error states**: when something fails to load (e.g. a chart's price history), show the sad money
  bag (`img/bag-sad.svg`, 96 px, gently swaying; still with reduced motion) above a short `--ink-3` line.
  Empty states ("No history for this range") stay plain text.
- **Toasts** float above the tab bar; actions (Undo) are underlined text.
- **Add / edit sheet**: title left in Manrope, Save and ✕ right, no divider; the "Bought [10] for
  [€100] each [today]" sentence with pink pills; on phones the keyboard stays up while it's open.

## Data and copy

- Euros by default (`€1,234.56`); US tickers in dollars only where the source is in dollars.
- Cost of a sale follows the setting on the You page: moving average by default (gleitender
  Durchschnittspreis, like flatex Austria: every buy blends into one average per position; a sale
  takes units out at that average) or FIFO (oldest buys first, as in Germany). Which buy rows show
  as "sold" always follows FIFO. Same-day sells that held units cover go before that day's buys.
- Returns per position = open gain + realised gain, divided by everything put in (still held + cost
  of what was sold). Totals follow the same rule.
- Dates: "Today", "Yesterday", "Mon 9 Nov", "17 Sept 2026"; 24-hour times.
- Names: your own nickname if set, else the instrument name.
- Never invent numbers; missing prices say so ("no live price") and are valued at buy price.
- Keep labels short and literal: "Biggest winner", "Net today", "Sold for". No "for you", no
  "incl. …" hints when the number already includes it.

## Fetching prices (onvista and other sources)

onvista limits bursts of requests (HTTP 429 "too many requests"); in Dec 2026 a burst left Month by
month empty for everything but crypto. So:

- **One door**: every onvista request goes through `ovFetch` (`js/onvista.js`): at most 2 at a
  time, spaced out; a 429 pauses the whole queue (1, 2, 4, then 8 s) before retrying; 15 s timeout. Never call `fetch` on onvista directly.
- **First things first**: what the person opened (a chart) jumps the queue; background loads (the
  map, month by month) pass `{ background: true }`.
- **Look it up once**: the price lookup remembers where onvista keeps a security (`kind`, `ov`);
  charts and cards reuse it (`known`) instead of searching again. Only the history is fetched.
- **Keep what doesn't change**: finished months' prices live on the device (`stonks-month-ends-v2`);
  only the running month is loaded. Prefer this over re-fetching for anything historical.
- **Show the last copy**: chart history is kept on the device (`stonks-history`, minutes for
  intraday ranges, 6 h for daily ones); when onvista is busy or offline, the stored copy is shown.
- **Never silently empty**: when data is missing, say so ("Some prices didn't load. Trying again
  shortly.") and retry by itself; don't cache a failed or gappy result for the whole visit.
- **Main source**: prices and history come from Lang & Schwarz (`js/ls.js`) through stonks' own
  relay (`worker/ls-proxy.js` on Cloudflare; address in `js/proxy-config.js`, written by the
  "Deploy price relay" workflow). L&S answers in euros from its own exchange, so a price can differ
  from gettex by a few cents. onvista is used for search and as a fallback only: since Dec 2026 it
  refuses unsigned price and history requests, and we don't work around that.
- **Intraday detail**: L&S only gives today's minutes. The relay saves each requested instrument's
  day at 15-minute steps every evening (every day: L&S also trades at weekends; kept a year).
  1W shows collected days by the quarter hour, 1M every two hours, other days by their close.
  Ranges longer than a day leave out Saturdays and Sundays (L&S trades then, but barely moves).
- **Each day the same width**: line charts give every calendar day the same width and place points
  inside a day by clock time. Nights and weekends don't become flat stretches, and a day known only
  by its close sits next to days known by the quarter hour without squeezing either.
- **New source or endpoint**: same rules (queue, retry, cache), and list it on the privacy page.

## Time ranges

One set everywhere: **1D · 1W · 1M · 6M · 1Y · 5Y · All** (price and portfolio charts, top movers,
the map). "All" reads "all time" in readouts. Month by month uses the part that has months: 6M, 1Y,
5Y and All. Crypto has no history past a year (CoinGecko's free plan), so its 5Y and All show "—".

## Motion and interaction

- Transitions 150–220 ms; respect `prefers-reduced-motion`.
- Tap a row → its chart unfolds inline; tap a total → the portfolio chart.
- Swipe between Overview and Portfolio: the page follows the finger (rubber band where there's
  nothing to go to); past a quarter of the width or with a flick it slides out (150 ms) and the next
  page slides in from the other side (300 ms, ease-out); otherwise it springs back. Tapping a tab
  slides in the same direction as the tab order. In edit mode, swipe a position left to delete.
- Text selection is cyan with plum text; focus rings are 2 px pink.

## Accessibility

- Real buttons and links, `aria-label` on icon-only buttons, `aria-expanded` on anything that unfolds.
- Gains and losses are never colour-only (signs and arrows).
- Touch targets ≥ 32 px (prefer 44 px for primary actions).

## Process

- Run `sh scripts/bump-version.sh` and `node tests/smoke.mjs` before committing (see `CLAUDE.md`).
- New colours, fonts or components: add them here and, for brand assets, to `brand.md`.
