# Light & dark mode, and brand

This file covers the two display modes (light and dark) and how the brand is applied
across them. The mode is chosen in the **user menu** in the top bar (see accounts.md and
overview.md).

## Light and dark mode

- The app renders in two modes, **light** and **dark**. The displayed mode follows a
  three-way choice — **light**, **dark** or **system** — made in the user menu. Light is
  the default until a choice is made.
- **System** follows the device's own light/dark setting and tracks it live: if the device
  switches (including a scheduled day/night change) while the app is open, the app follows.
- The choice (light, dark or system) persists in the browser and survives a refresh and a
  restart, the same as the rest of the app's per-browser state. It is not server data, so
  `npm run seed` and a different signed-in user do not touch it.
- This replaces the old light/dark button in the header; the choice now lives in the user
  menu, reachable from any screen.
- Switching mode restyles the whole app — the sign-in screen, the shell and nav, tables,
  detail pages, the pipeline board, charts, dialogs and toasts — with no screen left in the
  other mode.
- Light mode looks exactly as it did before this change. Dark-mode text meets the same
  contrast bar as light (see overview.md, criterion 7).

## Brand application (light and dark mode)

From the brand skill:

- **Fonts** (Google Fonts): Instrument Sans (headings + body); Instrument Serif (a
  tagline/quote accent only); JetBrains Mono (money, counts, IDs). Fonts are the same in
  both modes.
- **Surfaces**:
  - *Light:* page background `#F0F4F5`; white panels and cards.
  - *Dark:* page background `#04232E`; black panels and cards.
  - Both modes: rounded, **no outline**. No single-edge panel borders; no single-line
    border across the top of the page.
- **Colour roles**:
  - Primary Sea Green `#06D6A0`, Secondary Marigold `#FFC145`, Tertiary Coral `#F78C6B`
    for three-way groupings (pipeline stages, chart series). Add Information Cerulean
    `#118AB2` fourth, Highlight/alert Raspberry `#EF476F` fifth. These brand hues are the
    same in both modes for large fills and chart marks.
  - **Ink:** Midnight `#073B4C` on light, Sea Mist `#CDD8DB` on dark.
  - Sea Green and Marigold fail contrast for small text at full brightness, so **darken
    them for small text/headings on the light page and lighten them for small text on the
    dark page** (Concern 8); full hues stay fine for large fills and chart marks in both
    modes.
- **Tokens, one source of truth (Concern 11):** every colour above is a token with a light
  value and a dark value, defined in one place (e.g. CSS custom properties on a root
  `data-theme` / class set to the resolved mode — the chosen light or dark, or, for
  System, whichever the device is currently in). Components read tokens only — no component
  carries its own light-vs-dark branch, and no hex literal is repeated at a use site. This
  is what keeps light mode byte-identical to today and makes dark mode a token swap rather
  than a rewrite.
- **Stage → colour** (five open+terminal, so use the ordered palette): e.g. New = Sea
  Green, Qualified = Marigold, Proposal = Coral, Negotiation = Cerulean, with Won/Lost
  shown distinctly (Won green-forward, Lost Raspberry/muted). Keep this mapping in one
  place (as tokens, per above) and reuse it on the board, the funnel and deal badges in
  both modes.
- **Late** indicator: Raspberry accent (alert role) on late deal rows and cards, in both
  modes.
- **Charts, dialogs and toasts** follow the active mode: chart surfaces, axes, gridlines,
  tooltips and legends read the same tokens as the rest of the app, and modal/toast
  backgrounds use the mode's panel colour (per `dataviz` for chart design).
- **Tone**: plain business English, short labels, no jargon, no exclamation marks, money
  always with its currency (USD, `$`). No LLM-smell phrasing.
