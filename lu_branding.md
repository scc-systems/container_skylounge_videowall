# Lancaster University Branding Reference

Distilled from *Lancaster University Brand Guidelines* (last updated 06/06/2025).
Queries: `marketing-office@lancaster.ac.uk`. Logo artwork comes from the Marketing Office.

---

## Colours

### Primary palette

Lead with red and grey before introducing any secondary colour.

| Name | Hex | RGB | CMYK |
|---|---|---|---|
| Lancaster red | `#B5121B` | 181, 18, 27 | 0, 100, 96, 28 |
| Dark grey (formerly Quaker grey) | `#555656` | 85, 86, 86 | 0, 0, 0, 80 |
| White | `#FFFFFF` | 255, 255, 255 | 0, 0, 0, 0 |
| Black | `#1E1F1F` | 30, 31, 31 | 0, 0, 0, 100 |

Note black is `#1E1F1F`, not `#000000`.

### Secondary palette

| Name | Hex | RGB | CMYK |
|---|---|---|---|
| Green | `#38614A` | 56, 97, 74 | 77, 38, 70, 32 |
| Blue | `#205479` | 32, 84, 121 | 90, 60, 30, 16 |
| Pale grey | `#BEC0C2` | 190, 192, 194 | 29, 20, 20, 2 |
| Orange (accent) | `#FD9029` | 253, 144, 41 | 0, 52, 85, 0 |

- Don't pair blue and green together.
- Pale grey works alongside any other colour.
- Orange is an accent only — small highlights, drawing the eye to details.

### Approved tints

Only green, blue and pale grey have approved tints. Primary colours and orange must not be tinted. For print, tint the CMYK values rather than these RGB ones.

| Tint | Green | Blue | Pale grey |
|---|---|---|---|
| 100% | `#38614A` | `#205479` | `#BEC0C2` |
| 80% | `#60816E` | `#4D7694` | `#CBCDCE` |
| 60% | `#88A092` | `#7998AF` | `#D8D9DA` |
| 40% | `#AFC0B7` | `#A6BBC9` | `#E5E6E7` |

### Combination rules

Pick one of three schemes and stick to it:

1. **One colour** (plus black and white) — cleanest option, lets photography and headlines carry the page.
2. **One colour + pale grey** — for picking out or highlighting content.
3. **One colour and its tints** — "colour drenching". Use sparingly. If drenching in a secondary colour, red must still appear somewhere: via photography, iconography, or as a dominant colour on the cover / preceding pages.

### Accessibility

All approved combinations hit WCAG AA or AAA. The approved set narrows at smaller type sizes.

**14pt and above** — approved foreground/background pairings:

| Background | Approved foreground |
|---|---|
| Lancaster red | white |
| White | red, dark grey, green, blue, black |
| Pale grey | red, dark grey, green, blue, black |
| Orange | black |
| Dark grey | white, pale grey |
| Green | white, pale grey |
| Blue | white, pale grey |
| Black | white, pale grey |

**13pt and below** — the surviving pairings:

| Background | Approved foreground |
|---|---|
| Lancaster red | white |
| White | red, green, blue, black |
| Orange | black |
| Dark grey | white |
| Green | white |
| Blue | white |
| Pale grey | black |
| Black | white, pale grey |

At small sizes, red-on-pale-grey, dark-grey-on-white/pale-grey and blue/green-on-pale-grey drop out. Body text on pale grey should be black.

---

## Logo

- The wordmark and shield form a single unit — never separate them, re-proportion them, or reposition one relative to the other.
- Prefer the **primary** logo. Use the **reversed** version (white, with a grey stroke on the shield edge) on dark or photographic backgrounds where it reads more cleanly.
- **Mono** (solid black or solid white) is for exceptional cases only, e.g. promotional items with restricted colour counts. Clear it with the Marketing Office first.
- Position top-right of the page where possible; the logo is the hero element.
- **Clear zone:** minimum margin on all sides equal to the logo's own height (referred to as *U*). Nothing else inside that zone. More space is better.
- **Minimum print size:** 10 mm tall.
- **Social avatars:** shield alone, no accompanying text — put the account name in the handle or bio instead.
- Text-only fallback of the logo requires Marketing Office approval.

### Logo misuse to avoid

- Swapping the shield to the left of the wordmark
- Stacking the shield above the wordmark
- Shield alone (outside the social-avatar case)
- Primary (dark) logo on a red background
- Placing the logo over busy areas of a photograph where it loses legibility
- Reversed shield combined with dark wordmark, or any other mix-and-match of the two variants

---

## Typography

| Role | Typeface | Style |
|---|---|---|
| Primary headings | Lexia | slab serif |
| Secondary headings | Effra | sans serif |
| Body copy | Aktiv Grotesk | sans serif |

The slab/sans pairing is deliberate: slab for gravitas, sans for legibility.

Licences are held by some design and digital staff only — external agencies must source the fonts themselves.

**Internal / non-designed material** (Word docs, etc.): use **Aptos**, the Microsoft default. For accessible output, choose the *Custom* style set under *Design* and select the *Accessibility colours* option.

---

## File specifications

### Digital

- Colour mode: **RGB**
- Use only the approved RGB/HEX values above
- Resolution: **144 ppi minimum** (72 ppi is no longer sufficient)
- Export quality: start at maximum, step down until size and quality balance
- Confirm colour space is RGB on export

### Print

- Colour mode: **CMYK**
- Use only the approved CMYK values — do not convert from the hex codes
- Export: PDF, with the preset your printer specifies
- Digital printing for short runs; litho is cheaper and better quality at volume
- Test prints required before any large run
- Paper: **UPM Fine Uncoated** (wood-free uncoated offset)
  - 350 gsm — brochure/report covers, postcards
  - 170 gsm — leaflets
  - 110 gsm — internal pages of a brochure or report
- Printed swatches available from Creative Studio
- Print contacts: `design@lancaster.ac.uk` (Creative Studio), `sales@belmont.co.uk` (Belmont Press)

---

## Brand voice

Three qualities underpin everything written or narrated:

- **Confident** — knowledgeable, proud of what we've achieved, forward-looking
- **Straightforward** — inclusive, accessible, clear
- **Human** — friendly, informal, open to collaboration

Voice is who we are and stays constant; tone flexes with the audience. House style guidance is available from the Marketing Office.

---

## Photo and video style

Commissioned imagery should be **friendly and authentic**, **straightforward and focused**, and **emotive**.

- Mix wide-angle environmental shots with close-up detail and unusual perspectives
- Lean into building geometry to convey strength and confidence
- Show people collaborating, engaged, and interacting with their surroundings

---

## CSS custom properties

```css
:root {
  /* Primary */
  --lu-red: #B5121B;
  --lu-dark-grey: #555656;
  --lu-white: #FFFFFF;
  --lu-black: #1E1F1F;

  /* Secondary */
  --lu-green: #38614A;
  --lu-blue: #205479;
  --lu-pale-grey: #BEC0C2;
  --lu-orange: #FD9029;

  /* Approved tints */
  --lu-green-80: #60816E;
  --lu-green-60: #88A092;
  --lu-green-40: #AFC0B7;

  --lu-blue-80: #4D7694;
  --lu-blue-60: #7998AF;
  --lu-blue-40: #A6BBC9;

  --lu-pale-grey-80: #CBCDCE;
  --lu-pale-grey-60: #D8D9DA;
  --lu-pale-grey-40: #E5E6E7;

  /* Type */
  --lu-font-heading: "Lexia", Georgia, serif;
  --lu-font-subheading: "Effra", "Helvetica Neue", sans-serif;
  --lu-font-body: "Aktiv Grotesk", "Helvetica Neue", Arial, sans-serif;
  --lu-font-internal: "Aptos", "Segoe UI", sans-serif;
}
```

---

## Internal app UI patterns

A concrete visual system for SCC-internal web apps (ops consoles, dashboards,
admin tools). Built to sit inside the brand rules above — every rule here is
derivable from the brand doc but pre-decided so future apps don't have to
re-litigate the choices. Reference implementation:
[`container_dis-client-manager`](https://github.com/scc-systems/container_dis-client-manager).

Tailwind is assumed throughout; a plain-CSS project can copy the values.

### Layout & rhythm

- **Container**: `max-w-3xl` (≈768 px). Wider feels marketing-y; narrower
  compresses button grids awkwardly on mobile.
- **Horizontal gutters**: `px-4 sm:px-6`.
- **Vertical rhythm inside `<main>`**: `py-6 sm:py-10`, cards separated by
  `space-y-6 sm:space-y-8`.
- **Header**: white background, title in slab-serif on the left, logo top-right
  (per brand). No border below.
- **Header → body separator**: a **6 px LU-red band** (`h-[6px] bg-lu-red`).
  This is the only place the primary colour is used as a decorative block —
  small, precise, editorial.
- **Footer**: full-width `bg-lu-pale-grey text-lu-black` band, inner content
  reuses the `max-w-3xl` container, one-line legal / attribution copy.

### Typography stack

| Role     | Family                                                                                            | Weights   |
|----------|---------------------------------------------------------------------------------------------------|-----------|
| Headings | `"Roboto Slab", "Lexia", Georgia, Cambria, "Times New Roman", serif` (letter-spacing `-0.01em`)   | 400 / 500 |
| Body     | `Aptos, "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif`      | 400 / 600 |

- Lexia and Aktiv Grotesk are licensed — **Roboto Slab** (Google Fonts, Apache
  2.0) is a legal free stand-in that reads similarly at heading sizes.
- Load Roboto Slab via `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Roboto+Slab:wght@400;500;700&display=swap">`
  or self-host the woff2 for air-gapped installs.
- Body sticks to Aptos + system fallbacks — matches the brand's "internal /
  non-designed material" rule and gives first-paint with no network cost.
- Ship a `.h-slab` helper class so any element can opt into slab: `font-family:
  theme('fontFamily.slab'); letter-spacing: -0.01em;`.

### Palette — Tailwind config

```js
// tailwind.config.js — copy into any SCC-internal app
theme: {
  extend: {
    colors: {
      lu: {
        red:            "#B5121B",
        "dark-grey":    "#555656",
        black:          "#1E1F1F",
        "pale-grey":    "#BEC0C2",
        "pale-grey-80": "#CBCDCE",
        "pale-grey-60": "#D8D9DA",
        "pale-grey-40": "#E5E6E7",
        green:          "#38614A",
        blue:           "#205479",
        orange:         "#FD9029",
      },
    },
    fontFamily: {
      sans: ["Aptos","Segoe UI","-apple-system","BlinkMacSystemFont","Roboto","Helvetica","Arial","sans-serif"],
      slab: ["Roboto Slab","Lexia","Georgia","Cambria","Times New Roman","serif"],
    },
  },
},
```

### Palette usage — practical rules

- **Default scheme**: LU red as the single accent + black + white + pale-grey
  neutrals. Matches the brand's "one colour + black/white" combination rule.
- **Small text (`text-xs`, `text-sm`) on pale-grey backgrounds**: use
  `text-lu-black`, not dark-grey. Brand's AA table drops dark-grey-on-pale-grey
  at ≤13 pt.
- **Semantic accents**: success = LU green, error = LU red, info/warning = LU
  orange (accent only, never as a fill for large surfaces — brand rule).
- **Never** re-colour the SCC logo with CSS filters. Ship two SVG variants:
  - `scc_logo.svg` (dark primary) on light backgrounds
  - `scc_logo_white.svg` (reversed) on dark/red backgrounds
- Corner radius: **square across the board** (`rounded-none`). Lancaster's own
  web presence avoids curves; matching keeps the "editorial rather than
  app-chrome" feel.

### Component library — ready-to-paste CSS

Drop this into a `@layer components` block. It's the concrete implementation
of every pattern below.

```css
@layer components {
  /* Card */
  .card { @apply bg-white border border-lu-pale-grey p-5 sm:p-6; }
  .card-title { @apply text-xl sm:text-2xl font-medium text-lu-black leading-tight; }
  .card-title-rule { @apply mt-2 mb-3 h-[3px] w-10 bg-lu-red; }
  .card-description { @apply text-sm text-lu-dark-grey leading-snug mb-4 max-w-prose; }

  /* Buttons — min 48px tap target, square, semibold */
  .btn {
    @apply inline-flex items-center justify-center gap-2
           px-4 py-3 min-h-[3rem] w-full font-semibold text-base
           transition-colors duration-150 select-none
           active:translate-y-px focus:outline-none focus:ring-2 focus:ring-offset-2;
  }
  .btn-primary  { @apply btn bg-lu-red   text-white hover:bg-[#901017] focus:ring-lu-red; }
  .btn-danger   { @apply btn bg-lu-black text-white hover:bg-lu-dark-grey focus:ring-lu-black; }
  .btn-ghost    { @apply btn bg-white text-lu-black border border-lu-pale-grey hover:bg-lu-pale-grey-40 focus:ring-lu-dark-grey; }
  .btn-cooldown { @apply btn bg-lu-pale-grey-40 text-lu-dark-grey cursor-not-allowed pointer-events-none; }

  /* Flash / toast */
  .flash-base { @apply bg-lu-pale-grey-40 text-lu-black; }
  .flash-ok   { @apply flash-base border-l-4 border-lu-green; }
  .flash-err  { @apply flash-base border-l-4 border-lu-red; }
  .flash-info { @apply flash-base border-l-4 border-lu-orange; }
}
```

### Card structure

```
┌─ .card ─────────────────────────────┐
│  .card-title    (slab serif)        │
│  ──── .card-title-rule (3px red)    │
│  .card-description   (small, muted) │
│  [action grid / content]            │
└─────────────────────────────────────┘
```

- The 3px red rule is the editorial "pip" that separates title from content —
  keep it short (`w-10`, never longer than the title).
- Description is optional; when present, always `max-w-prose` so long copy
  doesn't stretch full card width.

### Button semantics

| Class          | Use for                                                              |
|----------------|----------------------------------------------------------------------|
| `btn-primary`  | Standard positive action (submit, fire, save)                        |
| `btn-danger`   | Destructive / gravity-carrying action (delete, reboot, cascading op) |
| `btn-ghost`    | Secondary action (Cancel, dismiss modal)                             |
| `btn-cooldown` | Disabled state after a fire; add `disabled aria-disabled="true"`     |

- Always full-width inside their parent — the min-48 px height is the anchor
  on mobile; desktop lets them expand horizontally in a grid.
- Focus ring is always 2 px offset 2 — visible from keyboard, invisible for
  pointer users (browsers set `focus-visible` for us via Tailwind default).

### Mobile-first grids

- **Button grids**: `grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3`.
- **Trailing gap on mobile**: when the item count is odd and the last row has
  an empty cell, have a "spanning" element (e.g. an "All" button) fill it via
  `col-span-1 sm:col-span-3`. If the count is even, use `col-span-2
  sm:col-span-3` so it spans the whole row on mobile too.

### Feedback surfaces

**Flash toast** — anchored bottom of viewport:

```html
<div id="flash"
     class="fixed inset-x-0 bottom-0 z-40 mx-auto max-w-3xl px-4 pb-[env(safe-area-inset-bottom)]">
</div>
```

- Populate with an inner card carrying one of the `.flash-ok/err/info` classes.
- Auto-dismiss after 8 s via a tiny inline `setTimeout` — feels lighter than
  a component library and works over htmx swaps.
- iOS safe-area padding matters on notched phones.

**Confirm modal** — for any destructive / cascading action:

```html
<div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 p-4">
  <div class="w-full sm:max-w-md bg-white p-5" role="dialog" aria-modal="true">
    <h2 class="text-lg font-semibold h-slab">Confirm: …</h2>
    <p class="mt-1 text-sm text-lu-dark-grey">Explain what will happen.</p>
    <ul class="mt-3 space-y-1 text-sm">…targets/impact list…</ul>
    <div class="mt-5 grid grid-cols-2 gap-2">
      <button class="btn-ghost">Cancel</button>
      <button class="btn-danger">Confirm</button>
    </div>
  </div>
</div>
```

- Mobile: bottom-aligned (`items-end`) for thumb reach. Desktop:
  `sm:items-center`.
- Grid of Cancel (ghost) + Confirm (primary or danger).
- Always list the concrete impact — "will fire against N kiosks" — never a
  bare "are you sure?".

### Motion — pie-clock cooldown

Use for any "you must wait N seconds before re-firing" or "this is running,
approximate progress" indicator. Server-driven; the client just plays the
animation.

```css
@property --pie-pct {
  syntax: '<percentage>';
  inherits: false;
  initial-value: 0%;
}
@keyframes pie-drain {
  from { --pie-pct: 0%; }
  to   { --pie-pct: 100%; }
}
.pie {
  --pie-pct: 0%;
  width: 1.1rem; height: 1.1rem;
  border-radius: 9999px;
  background: conic-gradient(transparent var(--pie-pct), currentColor 0);
  box-shadow: inset 0 0 0 1px currentColor;
  color: theme('colors.lu.red');
  display: inline-block; flex-shrink: 0;
  animation: pie-drain var(--total-ms, 10000ms) linear forwards;
  animation-delay: calc(0ms - var(--elapsed-ms, 0ms));
}
@media (prefers-reduced-motion: reduce) { .pie { animation: none; } }
```

Usage — the server injects the durations as CSS custom properties per render:

```html
<span class="pie" style="--total-ms:10000ms;--elapsed-ms:3000ms;"></span>
```

- Negative `animation-delay` = "start the animation this far in" — so a page
  reload mid-cooldown resumes the pie at the right fraction with no JS.
- `currentColor` = the pie inherits its host's text colour. Change context,
  change tint.
- Always guard non-essential motion behind `prefers-reduced-motion`.

### Interactive stack (recommended for internal ops apps)

- **Server-rendered HTML + htmx** — no SPA build step, no auth on the app
  itself (reverse proxy on scc-www handles TLS, IP allow-list, basic auth).
- **`hx-swap-oob="innerHTML:#flash"`** — cross-region flash updates without
  breaking the primary swap.
- **`hx-trigger="load delay:XXms"`** — for cooldowns and other known-interval
  self-refresh; no polling needed.
- **`HX-Request: true` header check** on POSTs — a free CSRF gate: real
  cross-site POSTs from the browser won't include it.
- **TOML for config**, hot-reloaded via `fsnotify` on the parent directory
  (single-file watches break under editor rewrites on many platforms). Fail-
  fast on initial parse, keep-previous-config on subsequent bad edits.

### Accessibility checklist

- Every icon-only interactive element needs `aria-label`.
- Colour never carries meaning alone — flash toasts pair their coloured rule
  with textual status.
- Logo `alt` text: "Lancaster University — School of Computing &
  Communications" (or the specific school variant).
- `prefers-reduced-motion` respected for all decorative animation.
- Tap targets minimum 48 × 48 px on primary interactive elements.
- Contrast pairs restricted to the AA-approved table from the brand doc.
