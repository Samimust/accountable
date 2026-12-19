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
- **Tests**: 33 pytest (domain, API, dashboard, frozen clock), 17 Vitest
  (money, blockers, pipeline totals, chart shaping, DataTable, DeleteDialog),
  10 Playwright e2e (the full walkthrough against real Chrome). `npm test` runs
  all three and passes; the e2e suite starts the app itself against its own DB.
- **Human walkthrough** (criterion 8): every screen checked by eye in a real
  browser; drag across and within columns persists and updates totals live;
  late deals stand out; no console errors.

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
