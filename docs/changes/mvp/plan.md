# Build plan — Accountable MVP

How we build the MVP described in `docs/intent.md` and `docs/spec.md`, on the stack in `docs/TECH_STACK.md`. No code yet; this is the plan.

## Files that change

**Scaffold / root**

- `package.json` (root) — scripts: `dev`, `test`, `seed`; `frontend/` workspace
- `pyproject.toml`, `uv.lock` (root) — backend deps via uv

**Backend (`backend/`)**

- `db.py` — SQLAlchemy Core engine, metadata, the four tables
- `domain.py` — `is_open` / `is_late` / `stage_default_probability` / `expected_revenue` / dashboard aggregates; injectable `today()`
- `schemas.py` — Pydantic request/response (money as integer cents)
- `seed.py` — sample data relative to today; auto-seed on a new DB
- `main.py` + `routes/` — FastAPI app, CRUD, stage rule, delete-block 409, `/api/dashboard`, `/api/meta/stages`

**Frontend (`frontend/`)**

- `main.tsx`, `App.tsx`, router, TanStack Query client
- `brand.css` / tokens — fonts, colors, darkened Sea Green and Marigold
- `lib/api.ts`, `lib/money.ts`, `lib/stages.ts`
- `components/DataTable.tsx`, `DeleteDialog.tsx`, `ActivityForm.tsx`
- `pages/` — Dashboard, Organizations, Contacts, Deals, Pipeline, plus detail pages
- `components/charts/` — line, bar, funnel (mockup A direction)
- `components/board/` — dnd-kit columns, cards, totals

**e2e (`e2e/`)**

- `playwright.config.ts`, `tests/walkthrough.spec.ts`

## Order of work

1. Scaffold root + backend + frontend + e2e skeletons
2. Data model + domain helpers + pytest (frozen clock) — no API yet
3. Seeder (relative to today) + `npm run seed` + auto-seed
4. JSON API: CRUD, stage/probability rule, stage_change activity, delete-block, dashboard
5. Frontend shell + brand tokens + reusable table + detail pages
6. Pipeline board (dnd-kit) with persisted `board_position` + live totals
7. Dashboard charts (dataviz skill, mockup A direction)
8. e2e suite, then the human walkthrough (criterion 8)

## Risks

- `board_position` durability across refresh and restart — the fiddly core; write positions back on drop
- Board drag constrained to the four open columns; Won/Lost only from a page or row
- `probability_is_manual` must clear on a stage change
- Time-dependent "today" — freeze the clock in tests, seed relative to today
- Expected revenue is open deals only; one shared helper so board and dashboard can't drift
- Delete-block 409 payload must carry named blockers for exact dialog copy
- Integer-cents arithmetic everywhere; convert only at the display edge
- Brand contrast: darken Sea Green and Marigold for small text
- "Visually stunning" is a human gate, not just green tests

## Traceability

Each spec section mapped to the plan phase (from Order of work) that delivers it.

| Spec ID | Requirement | Phase(s) |
|---|---|---|
| §1.1 | Who/where; local run; `dev` / `test` / `seed` commands | 1, 3, 8 |
| §1.2 | The five sections | 5, 6, 7 |
| §1.3 | Record kinds (Organization, Contact, Deal, Activity) | 2, 4 |
| §1.4 | Stage probabilities + manual-probability rule | 2, 4 |
| §1.5 | Table behaviour: search, sort, add, edit, delete + delete-block | 4, 5 |
| §1.6 | Activities, timelines, follow-ups, stage_change entries | 4, 5 |
| §1.7 | Pipeline board: columns, drag, add-in-column, live totals | 6 |
| §1.8 | Expected revenue & totals (open deals only) | 2, 4 |
| §1.9 | Dashboard window (trailing 12 months by close date) | 2, 4, 7 |
| §1.10 | Sample data relative to today | 3 |
| §1.11 | Persistence & reset (SQLite, `seed`, auto-seed) | 3 |
| §1.12 | Out of scope (nothing built) | — |
| §1.13 | Success criteria 1–8; criterion 8 human gate | 8 |
| §2.1 | Architecture (frontend / backend / e2e / SQLite) | 1 |
| §2.2 | Library choices | 1, 5, 6, 7 |
| §2.3 | Data model (4 tables, stage_change as activity) | 2 |
| §2.4 | Shared domain helpers; injectable `today()` | 2 |
| §2.5 | JSON API, 409 delete payload, `/api/dashboard`, `/api/meta/stages` | 4 |
| §2.6 | Frontend structure (shell, table, detail, board, dashboard) | 5, 6, 7 |
| §2.7 | Brand application (light mode) | 5, 7 |
| §2.8 | Testing (pytest, Vitest, Playwright) | 2, 8 |
| §2.9 | Running & resetting; STATUS.md run instructions | 3, 8 |

## Proof

**Unit — pytest (backend)**

- `is_open` / `is_late` (incl. null close_date never late) / `stage_default_probability`
- `expected_revenue` over open deals only; Won → revenue-won; Lost → nothing; integer cents
- stage move sets the default probability; manual flag kept, then cleared on move
- stage_change activity written on a move
- delete-block payload: org with contacts/deals, contact with deals/activities → 409 + blockers
- dashboard aggregates: 12-month bucket by close_date, funnel per stage (frozen clock)
- CRUD happy paths + 422 on bad input

**Unit — Vitest (frontend)**

- table search + click-to-sort
- delete dialog renders copy from the 409 blocker payload
- board per-column and board totals recompute on a move
- chart data shaping (line / bar / funnel)
- money cents ↔ dollars; form validation (Zod)

**End-to-end — Playwright + Chrome**

- start → dashboard shows sample data on every screen
- add / search / sort / edit / delete each record; a blocked delete shows the right text
- filter contacts by status; detail pages show linked records
- drag across columns and within a column; stage, probability and totals change and survive a refresh
- add a deal into a column (starts at that stage); late deals stand out
- log activity + follow-up → timeline newest-first + dashboard task
- mark a deal Won → dashboard updates
- assert no console errors throughout
