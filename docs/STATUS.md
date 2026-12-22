# Status

## Where we are

MVP built per `docs/plan.md`, following its order of work. All of `docs/spec.md`
is implemented and the full test suite is green.

## Done

- **Planning**: `intent.md`, `TECH_STACK.md`, `spec.md`, `plan.md` and the three
  dashboard/pipeline mockups (mockup A is the chosen direction).
- **Scaffold**: root `package.json` (npm workspaces `frontend/` + `e2e/`, the
  `dev`/`test`/`seed` scripts), `pyproject.toml` + `uv.lock` at the root.
- **Backend** (`backend/`, FastAPI + SQLAlchemy Core + SQLite):
  - `db.py` — the four tables (organizations, contacts, deals, activities),
    money as integer cents, `board_position`, `probability_is_manual`.
  - `domain.py` — single source of truth: `is_open` / `is_late` /
    `stage_default_probability` / `expected_revenue`, dashboard aggregates
    (12-month bucketing, funnel), with an injectable `today()`.
  - `schemas.py` — Pydantic request/response validation.
  - `seed.py` — sample data generated relative to today; `seed_if_empty`
    auto-seeds a new DB; `python -m backend.seed` resets it.
  - `main.py` + `repo.py` + `dashboard.py` — CRUD, the stage/probability rule,
    automatic `stage_change` activities, delete-blocking with a 409 blocker
    payload, `/api/dashboard`, `/api/meta/stages`.
- **Frontend** (`frontend/`, React + Vite + TS): brand tokens (light mode),
  app shell + routing + TanStack Query, reusable TanStack-Table component,
  delete dialog reading the 409 payload, record + activity forms (RHF + Zod),
  the five sections with detail pages and timelines, the dnd-kit pipeline board
  with persisted positions and live totals, and the dashboard charts (Recharts
  line + bar, SVG tapering funnel) following mockup A.
- **Tests**: 33 pytest (domain, API, dashboard, frozen clock), 46 Vitest
  (money, blockers, pipeline totals, chart shaping, DataTable, DeleteDialog,
  DealForm, theme helpers + hook, ThemeToggle), Playwright e2e (the full
  walkthrough plus the dark-mode toggle/persistence check, against real Chrome).
  `npm test` runs all three and passes; the e2e suite starts the app itself
  against its own DB.
- **Human walkthrough** (criterion 9): every screen checked by eye in a real
  browser, in both light and dark mode; drag across and within columns persists
  and updates totals live; late deals stand out; no console errors.
- **Dark mode** (branch `dark-mode`): a light/dark toggle in the sidebar,
  defaulting to light and remembered across reloads. Colours live in one place
  as CSS tokens — the light `:root` plus a `[data-theme="dark"]` override block
  in `brand.css` — with the former scattered hex literals in `app.css`, the
  charts and `Badge` migrated onto those tokens (no new dependencies). The
  attribute is set from storage by a tiny inline script in `index.html` before
  first paint, so dark users see no flash. Charts, dialogs and timeline messages
  follow the mode; dark text clears the same WCAG bar as light. Screenshots of
  the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`.

## Multi-user (branch `multi-user`) — in progress

- **Part 1A — backend auth & stamps (done):**
  - `backend/auth.py` (new) verifies the bearer access token against Supabase
    `/auth/v1/user` behind a module-level seam (`fetch_supabase_user`) that tests
    fake with no network; missing/rejected token ⇒ 401. `backend/config.py` (new)
    reads `SUPABASE_URL` / `DATABASE_URL` from the environment.
  - Every `/api` route requires the verified user (`require_user` dependency),
    except the open `/api/health` and the gated `/api/test/reset`.
  - All four tables carry `created_by` / `updated_by` (text, no FK); writes stamp
    them from the verified token (`created_by`+`updated_by` on create,
    `updated_by` on update), never from the body. Detail reads expose `created_by`.
  - `backend/db.py` `make_engine` uses `DATABASE_URL` (Postgres) when set, else
    SQLite as before. `seed.py` stamps sample rows with a fixed `seed-user` id.
  - Tests: `backend/tests/test_auth.py` (token 401/resolve paths, stamp flow,
    body-injection ignored, import-without-env) all green and sub-second.

- **Part 4 — deployment & end-to-end (done):**
  - `render.yaml` (new): one Render web service (free plan). Build installs the
    backend with `uv` and the frontend with `npm`, then builds the Vite app,
    mapping the project's `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` onto the
    `VITE_SUPABASE_*` names the browser reads. Start runs uvicorn serving both
    the API and the built frontend. Supabase/DB values are entered in Render's
    dashboard (`sync: false`), never committed — gitleaks stays clean.
  - `backend/main.py`: FastAPI now serves the built frontend
    (`frontend/dist`) alongside `/api` — hashed assets under `/assets` and an
    `index.html` SPA fallback for any non-`/api` path, so client-side routes
    survive a hard refresh. The fallback never shadows `/api` (unknown `/api`
    paths still 404 as JSON). The mount is active only when a build is present,
    so local dev and the tests are unchanged. A startup hook runs
    `seed_if_empty` (create tables + seed only when empty) so a fresh Supabase
    Postgres is ready at boot and restarts are idempotent.
  - Offline auth for e2e / ui-check: `backend/auth.py` gained a gated test seam
    (`ACCOUNTABLE_FAKE_AUTH`, off by default, same discipline as
    `ACCOUNTABLE_ALLOW_RESET`) that accepts any non-empty token without reaching
    Supabase. The e2e browser stubs the Supabase GoTrue auth calls
    (`e2e/support/auth.ts`) and signs in with a fake password; the dev server
    gets placeholder `VITE_SUPABASE_*` so the client builds. No test reaches
    Supabase and `npm run check` passes with `.env` absent.
  - e2e: `playwright.config.ts` passes the gates/placeholders; `walkthrough` and
    `theme` specs now sign in through the gate. New coverage: the user-menu theme
    (light/dark/System, System follows and reacts to the device, survives a
    reload), sign out returns to the sign-in screen, and the top-bar search finds
    an organization, a contact and a deal and opens one (case-insensitive
    substring). All assert a clean console.
  - New env vars: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`
    (→ `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` at build time).
    See `README.md` and `docs/specs/accounts.md`.

### Multi-user review pass — fixed

A review of `multi-user` against `main` (Bugs / Security / Spec / Standards)
found three Important issues, all now fixed. Each is a first occurrence in the
findings log, so recorded here and not codified.

- **Important — the test-only fake-auth bypass had no production guard.**
  `ACCOUNTABLE_FAKE_AUTH` accepts any non-empty token, and nothing stopped it
  running against a deployment. Startup now refuses to boot when it is set
  together with `DATABASE_URL` (`backend/auth.py` `assert_safe_startup`, wired
  into the lifespan in `backend/main.py`), and the seam is documented in
  accounts.md / testing.md.
- **Important — a Supabase outage signed everyone out.** Any non-200 from
  Supabase, and uncaught timeouts / bad bodies, became a 401, which the frontend
  treats as "signed out". `fetch_supabase_user` now returns `None` only on a real
  rejection (Supabase 401/403); a timeout, network error, 5xx/429 or unreadable
  body raises `AuthUnavailable`, which `require_user` maps to **503**. The
  frontend signs out only on 401, so a transient outage keeps the session.
- **Important — existing SQLite databases broke** on the new
  `created_by`/`updated_by` columns, which `create_all` never added to a table
  that already existed. `db.create_all` now also `ALTER TABLE … ADD COLUMN`s any
  new nullable column a table is missing (additive only), so an old
  `accountable.db` keeps working. New tests: `backend/tests/test_db.py`, plus
  outage/guard tests in `test_auth.py`.

## Review findings (branch `mvp` vs `main`) — fixed

A review against `docs/REVIEW.md` (Bugs / Security / Spec) found one Important
issue and four nits, all now fixed:

- **Important — editing a deal silently flipped `probability_is_manual` to
  true (broke §1.4).** The deal form always sent `probability` on every save,
  and the backend treated any `probability` in the patch as a hand-set value,
  so editing any field (e.g. a rename) marked an otherwise-default deal as
  "manual". Fixed by honouring an explicit `probability_is_manual` flag from the
  client: the form sends the flag it computes, and the backend uses it rather
  than inferring manual-ness from field presence.
- **Nit — failed board drag wasn't rolled back.** The pipeline's optimistic
  move had no `onError`; a failed PATCH left the card in its new slot until a
  refresh. Added a rollback that restores the pre-move state.
- **Nit — CORS was wide open** (`allow_origins=["*"]`). Narrowed to the local
  dev origins; overridable with `ACCOUNTABLE_CORS_ORIGINS`.
- **Nit — deal value edit could lose sub-dollar cents.** The value field used
  whole-dollar steps; switched to `step="0.01"` so the cents-everywhere
  invariant survives the edit UI.
- **Nit — contact-belongs-to-org wasn't enforced server-side.** The deal
  endpoints now validate that `primary_contact_id` belongs to the deal's
  organization (422 otherwise), matching §2.3.

### Second review pass — fixed

A follow-up review found one more Important issue and three nits, all now fixed:

- **Important — a new deal created at a non-New stage was mis-flagged manual at
  the wrong probability (broke §1.4).** In the Deals "Add" modal the stage
  dropdown is free, but the form's auto-sync left the probability at the New
  default (10) when the user switched to, say, Proposal without touching it; on
  submit that read as "manual 10%" instead of the Proposal default of 50%.
  Fixed by tracking whether the user actually edited the probability field: a
  new deal follows the stage default (manual=false) until the field is touched.
- **Nit — the create path had no stage-override safety net.** `create_deal`
  trusted the client's probability outright. It now re-derives the probability
  from the stage default whenever `probability_is_manual` is not true, so the
  backend is correct regardless of any form bug (mirroring the update path).
- **Nit — the new-deal stage-switch case was untested.** Added backend and
  frontend tests covering "create at a non-default stage without touching
  probability".
- **Nit — stray triple blank line** between `contact_in_org` and `deal_out` in
  `backend/repo.py`; removed.

### Dark-mode review pass — fixed

A review of `dark-mode` against `main` (Bugs / Security / Spec / Standards) found
one Important issue, since fixed; the four nits are tracked but not all actioned:

- **Important — funnel band labels regressed contrast in dark mode (broke §1.13 /
  criterion 8).** `Funnel.tsx` drew the band value labels as white on the stage
  fills. In dark mode those fills are the *lightened* inks, so white dropped to
  1.5–2.7:1 — below the bar the change itself promises ("dark text meets the same
  contrast bar as light"). Fixed with a `--funnel-label` token: white in light
  (so light stays byte-identical), Midnight `#073b4c` in dark, which lands at
  5.3–8.2:1 on the bright bands while keeping them vivid. Verified by eye in a real
  browser; the committed `dashboard-dark.png` was refreshed to match.
- **Nits (open):** stale "light mode only (MVP)" comment atop `brand.css`;
  hardcoded `rgba(7,59,76,…)` tooltip shadow/cursor literals in `DealsBar.tsx` and
  `RevenueLine.tsx` (survived the one-token sweep); plan said `App.tsx` would call
  `useTheme()` but only `ThemeToggle` does — harmless today, but a second caller
  would fork the state (consider a shared context or a note).

### UI-check follow-ups (dashboard + pipeline) — fixed

A browser UI-check of the dashboard and pipeline surfaced three clear issues, all
fixed:

- **Recent activity icons collapsed to left-edge slivers.** The `.ai` icon-tile
  sizing (width/height/`flex: none`) lived only under `.timeline .ai`, so the
  dashboard's `.act` list (which reuses the same tiles) had no fixed size and the
  flex row squished each tile to a colored bar — reading like the single-edge
  border the brand skill says to avoid. Shared the sizing rule with `.act .ai` in
  `app.css`.
- **Revenue line over-smoothed.** `RevenueLine.tsx` used `type="monotone"`, whose
  curve dipped to $0 between months and overshot, misrepresenting the data.
  Changed to `type="linear"`.
- **Dark-mode panels/cards separated weakly.** Panels (`--panel`) and columns
  (`--col-bg`) are black (brand rule) but darker than the page, so a drop shadow
  barely reads on the dark page and surfaces ran together. A first attempt lightened
  the surfaces to teal (`#0a2f3c`/`#072634`); review caught that this broke the
  brand's "black panels" rule, dropped `--ink-faint` below the §1.13 small-text
  contrast bar (4.75 → 3.69), and nearly erased `--hair` dividers — all for almost
  no extra separation (panel-vs-page 1.11 → 1.16). Reverted. Instead kept the black
  surfaces and added a `--panel-edge` hairline (dark `#15404e`, transparent in light)
  as a **full** rounded outline on panels, KPI tiles, cards and columns — brand bans
  single-edge borders, not even outlines. Separation now comes from the border
  (1.4–1.7:1 against the surrounds), contrast is restored, and light mode is byte-
  identical (edge transparent).

Verified by eye in a real browser, light and dark, console clean in both.
`npm run check:quick` passes.
Other UI-check notes left for the user to judge: drag-and-drop and card-click
behavior (needs manual verification — Playwright has no mouse-drag tool), the
funnel stage-color mapping vs spec §2.7's "e.g." suggestion, the hexagon funnel
shape, and the close-date field's locale date format.

## How to run the app

Prerequisites: Node 24+ and [`uv`](https://docs.astral.sh/uv/). From the repo root:

```
npm install          # frontend + e2e deps
uv sync              # backend deps
npm run seed         # create/reset the SQLite DB with sample data
npm run dev          # start backend (:8000) and frontend (:5173) together
```

Then open http://localhost:5173 — it lands on the dashboard with sample data.
A brand-new database is auto-seeded on first start, so `npm run seed` is only
needed to reset to the sample data.

- `npm run dev` — start the backend and frontend together.
- `npm test` — run all tests (pytest + Vitest + Playwright). The e2e tests start
  the app themselves against a separate database, so nothing else need be
  running and your data is untouched.
- `npm run seed` — reset the database to the sample data.

Playwright uses the installed Google Chrome.

**CI** (`.github/workflows/ci.yml`, on every push) runs `npm run check:quick`:
format, lint, type-checks, the secret scan and the unit tests with coverage. It
leaves out the Playwright end-to-end suite — run that locally with `npm run check`
(or `npm test`) before finishing a change.
