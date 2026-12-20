# Plan: dark mode

How we add a light/dark toggle to Accountable. Light mode stays byte-identical; dark mode
is a token swap driven from one place. No new dependencies. See `intent.md` and `spec.md`
(§1.14, §2.7, criteria 7–9).

## Files that change

**New**

- `frontend/src/lib/theme.ts` — `Theme` type (`"light" | "dark"`), storage key
  (`accountable.theme`), read/write helpers, and a `useTheme()` hook that holds the current
  theme, writes `data-theme` on `<html>`, and persists the choice. Default is `"light"`.
- `frontend/src/components/ThemeToggle.tsx` — the header control; reads `useTheme()`,
  flips light↔dark, labelled and keyboard-operable.
- `frontend/src/lib/theme.test.ts` — unit tests for the helpers and hook.
- `frontend/src/components/ThemeToggle.test.tsx` — unit tests for the toggle.

**Changed**

- `frontend/src/brand.css` — keep every current `:root` value as the light defaults; add a
  `:root[data-theme="dark"]` block overriding surfaces, ink, hairline, column bg, shadows,
  the darkened brand-ink steps (lightened for dark), and the chart tint tokens introduced
  below. Add new tokens for the tints now hardcoded in `app.css`/charts.
- `frontend/src/app.css` — replace the ~17 hardcoded hex values (white text on fills, row
  tints `#fff1d4`/`#e7f2f6`/`#e7f7f1`/`#fde3ea`, `#fafcfc`, `#eef3f4`, hover `#05c492`,
  `#fff`) with the tokens. No layout, radius or spacing change.
- `frontend/src/App.tsx` — mount the theme on first paint and place `<ThemeToggle />` in the
  sidebar header/footer (the app's header region; there is no top bar).
- `frontend/src/components/charts/DealsBar.tsx`, `charts/RevenueLine.tsx`,
  `charts/Funnel.tsx` — drop the `AXIS`/`GREEN`/grid `#eef3f4`/`#fff` literals; read the
  matching CSS tokens so axes, gridlines and labels follow the mode.
- `frontend/src/components/Badge.tsx` — replace the inline `#eef3f4` with a token.
- `frontend/src/components/Modal.tsx` — confirm the dialog/toast surface uses panel tokens.
- `e2e/tests/walkthrough.spec.ts` (or a new `e2e/tests/theme.spec.ts`) — add the toggle +
  reload-persistence check (criterion 8).
- `docs/STATUS.md` — record dark mode as done when finished.

## Order of work

**Phase 1 — tokens.** Introduce every needed token in `brand.css` light `:root`; migrate
the `app.css` and chart/Badge literals onto those tokens. No dark values yet. Light mode
must look unchanged — this phase is a pure refactor and the proof is the existing suite and
unchanged screenshots.

**Phase 2 — dark values.** Add the `[data-theme="dark"]` override block in `brand.css`
using the brand skill's dark surfaces (`#04232E` page, black panels, Sea Mist `#CDD8DB`
ink) and lightened Sea Green/Marigold for small text. Pick and pin the dark tint values.
Toggle by hand (devtools attribute) and eyeball every screen.

**Phase 3 — toggle + persistence.** Add `theme.ts`, `useTheme()`, and `ThemeToggle`; mount
on `<html>` before first paint to avoid a flash; wire it into `App.tsx`.

**Phase 4 — charts, dialogs, messages.** Verify Recharts marks, axes, tooltips, the funnel
and legends, plus modals and toasts, all follow the mode. Fix any that still read a literal.

**Phase 5 — tests + screenshots + docs.** Write the unit and e2e tests, capture the four
screenshots, update `STATUS.md`, run `npm run check`.

## Risks

- **Light mode drifting.** Tokenising `app.css` could shift a value unintentionally.
  Mitigate: Phase 1 is refactor-only; compare against current light-mode screenshots and
  keep every light value identical to today.
- **Recharts and CSS vars.** `stages.ts` already passes `var(--…)` strings to SVG `fill`,
  which works; but computed axis/grid colours that need JS (not inline `var()`) may need
  `getComputedStyle` read on theme change, or a re-render keyed on theme. Confirm early in
  Phase 4.
- **Flash of light on load.** If the attribute is set after React mounts, dark users see a
  flash. Mitigate: set `data-theme` from storage in a tiny inline script in `index.html`
  (or in `main.tsx` before render).
- **Contrast in dark.** Lightened Sea Green/Marigold must clear the same bar as light
  (criterion 7). Mitigate: check the chosen steps against WCAG AA before pinning.
- **Scattered overrides creeping back.** Any new literal defeats the one-source rule
  (Concern 11). Mitigate: a grep for hex literals in `src` is part of Phase 5 review.

## Proof

**Unit (Vitest)**

- `theme.test.ts`: default is light when storage is empty; `setTheme` writes storage and
  the `data-theme` attribute; a stored value is read back on init; an unknown stored value
  falls back to light.
- `ThemeToggle.test.tsx`: renders the current mode, clicking flips light↔dark, the control
  is reachable and labelled for keyboard/aria.
- Existing suites (DataTable, DeleteDialog, DealForm, lib, format) must still pass —
  evidence that Phase 1 changed nothing behavioural.

**End-to-end (Playwright + Chrome)**

- New: open the app (lands in light), toggle to dark and assert the page reflects dark
  (e.g. `data-theme="dark"` on `<html>` and a dark page background), **reload**, and assert
  it is still dark — then toggle back to light and assert it sticks. No console errors.
- The existing walkthrough continues to pass unchanged.

**Visual (criterion 9, release gate)**

- Screenshots saved in `docs/changes/dark-mode/`: dashboard light, dashboard dark, pipeline
  light, pipeline dark.
- `npm run check` passes (criterion 1).
