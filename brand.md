# stonks brand

How to use all this in the app (colours, type, layout, components, copy): see [`DESIGN.md`](DESIGN.md).

## Logo

A cartoon cloth money bag ("Sack"): hot-pink body, plum-black outline, electric-cyan neck band,
and the double-bar dollar sign on the front. Since 2026-12-13 it sits on the ground: a full belly that is
widest low down, a flattened base with a darker band, and a soft contact shadow. Above the band the
cloth opens into three soft, rounded flaps (middle one up, the sides drooping out) with two fold lines.
One long shine on the left plus a small speckle inside it; the right side and base are shaded.

- `favicon.svg` is the same bag for tab sizes: thicker outline, no shadow, speckle, folds or tip shine.
- `img/bag-sad.svg` is the same bag for error states: flaps drooping, tilted, X eyes, frown and a cyan tear.

- `img/logo.svg`: full logo, transparent background
- `img/dollar.svg`: the double-bar dollar on its own (single color, use as a CSS mask)
- Design canvas: https://claude.ai/artifact/ESW4eTMq8SsCW4Qubs7PuG

### The double-bar dollar

A heavy S with two parallel bars running through it, past the top and bottom. It is the
recurring Stonks glyph: section markers (the hero eyebrow), list icons, buttons. Tint it with
`background: var(--accent)` plus `mask: url(img/dollar.svg)`.

## Pink palette

Hot pink is the main highlight, electric cyan the second. Gains are neon mint, losses rose red: a red from the pink family that still reads as a loss. The hero headline uses them too: "up." in mint, "downs." in rose.

| Token | Hex | CSS var | Use |
|---|---|---|---|
| Plum black | `#151117` | `--bg` | Page background, text on pink, `theme-color`, icon background |
| Raised | `#201A23` | `--bg-2` | Cards, tab bar, sheets |
| Line | `#352B39` | `--line` | Borders, dividers |
| Text | `#FFF4F8` | `--ink` | Main text |
| Muted | `#CDB7C5` | `--ink-2` | Secondary text |
| Faint | `#A894A3` | `--ink-3` | Tertiary text |
| Hot pink | `#FF2E88` | `--accent` | Primary buttons, "+" tab, focus rings, active tab, dollar glyph |
| Pink hover | `#FF5CA3` | `--accent-hi` | Hover state of pink buttons |
| Gain | `#2EE6A6` | `--up` | Up moves, always with a + sign or ▲ |
| Loss | `#FF4D6A` | `--down` | Down moves, always with a − sign or ▼ |
| Warning | `#FFC861` | – | Stale prices, notes |
| Electric cyan | `#3CCBF4` | `--accent-2`, `--stocks` | Second highlight: text selection, logo neck band, stock tag and allocation, buy list rule |
| (ETFs) | `#FF2E88` | `--etfs` | ETF tag and allocation use the pink |

Logo colors: pink `#FF2E88`, pink shade `#C7176A`, pink highlight `#FFA9CF`, outline and $ `#151117`, neck band `#3CCBF4`, ground shadow black at 30 %.

Type on the site: **Manrope** for titles and the wordmark (`--display`; Light 300 for big titles, Regular 400 for small ones, no italics), Inter Tight (UI, body), JetBrains Mono (numbers). All self-hosted under `fonts/`.

Earlier palette (Sack: warm ink + rope gold) was tried and replaced on 2026-11-14.

### Chart slices

Categorical colours (allocation donut), in this order: pink `#FF2E88`, cyan `#3CCBF4`, violet `#9B7BFF`,
gold `#F5B700`, blush `#FFA3CF`, deep blue `#2F6FE0`; "Other" in `--ink-3`. Gain mint and loss rose are
never used for categories, so a slice never reads as up or down.

## Icons

| File | Size | Purpose |
|---|---|---|
| `favicon.ico` | 16, 32, 48 | Classic browsers; rendered from `favicon.svg` |
| `favicon.svg` | vector | Modern browser tabs |
| `favicon-96x96.png` | 96 | Fallback PNG |
| `apple-touch-icon.png` | 180 | iOS home screen (plum-black background) |
| `icon-192.png`, `icon-512.png` | 192, 512 | Manifest, `purpose: any` |
| `icon-maskable-192.png`, `icon-maskable-512.png` | 192, 512 | Manifest, `purpose: maskable`: full-bleed plum-black square, bag inside the safe zone |
| `site.webmanifest` | – | Name, colors, icons |

Android stays full color: the maskable icon fills every launcher shape, and there is deliberately
no `monochrome` icon, so themed-icon mode can't flatten it.
