# Overview

This file holds the product's cross-cutting description: the problem, who uses it and
where, the architecture, how it runs, what's out of scope, the success criteria, and the
concerns that span more than one area. Area-specific detail lives in the other files under
`docs/specs/`; see the index in `docs/spec.md`.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and
people's heads. Nobody can see at a glance which companies we deal with, who our
contacts are, what's in the sales pipeline, what happened last with a customer or what
needs doing next.

Accountable is a business management system: a sales CRM that will grow into a full
Business OS, including ERP. Today it is a complete sales CRM that a small team shares on
the web — think of it as a private Salesforce that does the everyday CRM essentials really
well. Everyone signs in and works on the same data, and each record shows who added it. It
should feel sharp, modern and professional, and be a pleasure to use.

## Concerns

Things worth deciding or watching before or during the build. None blocks starting; each
is called out so it isn't missed.

1. **Pipeline card ordering needs a stored position.** A card dropped anywhere in a
   column must stay exactly there after a refresh, including within its own column. That
   can't be derived from stage, value or date, so each deal needs a persisted ordering
   field. This spec uses a `board_position` column. Reordering must be durable across
   refresh and restart, which means the drag-and-drop interaction writes positions back
   to the API. This is the single most fiddly piece of the product; budget for it.
2. **"Won/Lost not draggable" vs. a general board.** Because Won and Lost are set only
   from a deal's page or row, the board can't be a plain "drag anywhere" kanban. Dragging
   must be constrained to the four open columns, and the close action lives elsewhere.
   The drag library choice must allow that constraint cleanly.
3. **Manual-probability tracking.** A probability "set by hand" is kept until the stage
   changes; a stage move overwrites it with the stage default. The backend needs to know
   whether the current probability was manual, which this spec stores as a
   `probability_is_manual` flag. Without it, the rule can't be enforced reliably.
4. **"Late" and dashboard buckets are time-dependent.** "Late", "upcoming/overdue
   follow-up" and the trailing-12-month window all read "today". Tests must control the
   clock (inject or freeze a reference date) or they'll be flaky. The sample data must be
   generated relative to today at seed time, not hard-coded to fixed dates, so screens
   stay alive whenever the app is first run.
5. **Timeline is a union of two sources.** A deal/contact timeline mixes logged
   activities and automatic "stage change" entries. This spec stores stage changes as
   activities of a dedicated type so the timeline, ordering and recent-activity feed are
   one query, not two merged lists. See the data model note.
6. **Expected-revenue accounting is easy to get subtly wrong.** Expected revenue and
   pipeline totals cover open deals only (New–Negotiation). Won feeds only "revenue won";
   Lost feeds nothing. Every total on the dashboard and board must apply this
   consistently. A shared, tested helper should compute these so the board and dashboard
   can't drift apart.
7. **Delete-blocking copy must be specific.** The confirm dialog must name what is
   blocking a delete and ask the user to reassign or delete those first. That means the
   delete endpoint returns the blockers (counts and, ideally, what they are), not just a
   409. Design the error payload for this up front.
8. **Brand brightness caveat.** Sea Green and Marigold are too bright for small text on
   white and must be darkened for headings/body; charts and large fills can use the pure
   hues. This affects token definitions, not layout, but it's easy to forget and makes
   text fail contrast.
9. **"Visually stunning" is a bar, not a checkbox.** Success criteria 7–9 require a human
   to view every screen in a real browser, in both modes, with a clean console. Playwright
   tests are necessary but explicitly not sufficient. Leave time for a real end-to-end
   walkthrough before calling it done.
10. **Scope discipline.** Several tempting features are explicitly out (roles/permissions,
    a sign-up page, password reset, mobile layout, AI, integrations, other currencies,
    tags/custom fields, editable stages, import/export). Sign-in, shared data, who-added
    stamps, the top-bar search and web deployment are **in** scope (see accounts.md), and
    so is dark mode: the app ships light, dark and follow-the-device, chosen in the user
    menu (see modes.md).
11. **Dark mode must stay in the tokens.** Both modes are driven by one set of colour
    tokens; there must be no per-component light/dark overrides scattered through the code.
    Light mode stays pixel-for-pixel as it is today apart from the new toggle, so the
    change is additive. Sea Green and Marigold are darkened for small text on white and
    lightened for small text on dark (Concern 8); charts, dialogs and toasts follow the
    mode too, and dark-mode text meets the same contrast bar as light (see modes.md and
    criterion 7).
12. **Tests must never reach Supabase.** `npm run check` and CI run with no internet and
    no Supabase settings, yet the real app signs in and talks to Supabase. The token check
    and the Supabase client need a seam the tests replace with a fake user id, so the whole
    suite runs offline and in under a second per unit test. Design that seam up front; do
    not let a test depend on a live Supabase call (criterion 1, see testing.md).
13. **The user id is a stamp, not a join.** Who-added / who-last-changed store the Supabase
    UUID as plain text with no users table to join to, so a detail page cannot turn an
    arbitrary id into a name by itself. "Added by" shows the signed-in person's own name
    for their own records and a short stable label otherwise; don't quietly add a
    per-request Supabase lookup or a mirrored users table to make it prettier.
14. **Same search on two databases.** Case-insensitive substring search must give the same
    results on SQLite (tests) and Postgres (deployment). Build the query so case-folding
    doesn't lean on a database-specific collation; test it on SQLite knowing Postgres must
    match (criterion 4, see accounts.md).

## Who and where

- A small sales team, each person signing in and using Accountable every day on the same
  shared data.
- Runs on the web: deployed as one Render web service, with the data and sign-in on
  Supabase, so it needs an internet connection to use. Light, dark or follow-the-device
  mode (see modes.md), laptop/desktop screen.
- People are given accounts in the Supabase dashboard; there is no sign-up page. Signing
  in, the token check on every request, and deployment are in accounts.md.
- Three documented commands (npm scripts at repo root): `npm run dev` (start),
  `npm test` (all tests), `npm run seed` (reset to sample data). The tests use their own
  SQLite databases and never reach Supabase. Same on Mac, Linux, Windows.

## The five sections

| Section | Purpose |
|---|---|
| **Dashboard** (landing) | Sales at a glance: revenue/deals won over trailing 12 months, open pipeline + expected revenue, a sales funnel, recent activity, upcoming/overdue follow-ups. Must include a line chart, a bar chart and a pipeline visual. |
| **Organizations** | Companies we do business with. Table + detail page (contacts and deals). |
| **Contacts** | People (leads, qualified, customers), filterable by status. Table + detail page (organization, timeline). |
| **Deals** | Potential sales with stage, value, close date. Table (late deals stand out) + detail page (details, timeline). |
| **Pipeline** | Board of deal cards, one column per open stage. Drag to re-stage or reorder; totals update live. |

Each section's requirements and design live in its own area file: dashboard.md,
records.md (organizations and contacts), deals.md, pipeline.md.

## Architecture

```
                      ┌─────────────────────┐
                      │  Supabase            │
                      │  Auth + Postgres     │
                      └───────┬──────┬───────┘
          sign in / token     │      │   verify token, SQL
        ┌─────────────────────┘      └──────────────┐
        │                                            │
┌───────▼────────────┐   JSON over HTTP   ┌──────────▼───────────┐
│  frontend/ (React)  │  ──────────────▶  │  backend/ (FastAPI)   │
│  Vite + TypeScript  │  ◀──────────────  │  SQLAlchemy Core      │
└────────────────────┘   (token on each   └──────────────────────┘
                           request)
```

On Render the frontend's static build and the backend are **one web service**; in
development they run as two processes (see accounts.md for deployment).

- **Backend** (`backend/`): Python 3.12, uv, FastAPI. SQLAlchemy **Core** (no raw SQL, no
  ORM models required). Postgres on Supabase in deployment; the tests use their own SQLite
  databases. Serves a JSON API and, in deployment, the built frontend. Creates tables and
  seeds sample data when the database is empty. Verifies each request's Supabase token
  (see accounts.md). Pydantic schemas for request/response validation.
- **Frontend** (`frontend/`, npm workspace): React + TypeScript + Vite. Signs in with
  Supabase Auth and sends the token with every request. Gets all data from the backend
  API. A top-bar search and a user menu with the theme and sign-out (see accounts.md).
  Light, dark or follow-the-device mode, chosen in the user menu (see modes.md).
- **e2e** (`e2e/`): Playwright Test against real Google Chrome; starts the app itself and
  signs in without anyone's real password, never touching Supabase (see testing.md).
- Repo root: `package.json` (scripts + `frontend/` workspace), `pyproject.toml` +
  `uv.lock`, and `render.yaml` describing the deployed service.

## Frontend shell

- **Shell**: left nav (Dashboard, Organizations, Contacts, Deals, Pipeline), brand header.
  The top bar holds a **search box** that finds any organization, contact or deal, and a
  **user menu** under the signed-in person's initials that holds the **theme** (light, dark
  or system) and **sign out** (see accounts.md and modes.md). The shell shows on every
  section, once signed in; signed out, the sign-in screen stands in its place.

The per-section frontend structure (the reusable table, the detail pages, the board, the
dashboard charts) is described in each area file, and the data-fetching approach in api.md.

## Running & resetting

- `npm run dev` — backend + frontend together.
- `npm run seed` — reset DB to sample data (also auto-seeds a new DB on first start).
- `npm test` — backend + frontend + e2e.
- `docs/STATUS.md` carries the authoritative run instructions once they work.

### Persistence & reset

- Every change persists: present after a browser refresh and after a restart (Postgres on
  Supabase in deployment; the local SQLite file in development).
- `npm run seed` resets the database to the sample data.
- An empty database is auto-seeded with sample data on first start, locally and on Render.

### Sample data

Realistic, generated relative to today so every screen looks alive on first run:
organizations across several industries; contacts at every status; deals at every stage
including some won and lost over past months, some expected to close ahead, and a few
running late; activities with some follow-ups due soon and some overdue.

## Explicitly out of scope

Roles and permissions (everyone signed in can do everything); a sign-up page, password
reset, magic links or social sign-in; phone/mobile layout; AI features;
email/calendar/phone integrations; non-USD currencies; reports beyond the dashboard;
tags/custom fields; editing the pipeline stages; import/export. Migrating the existing
local SQLite data into Supabase is also out — Supabase starts from the seeded sample data.
Sign-in, several people sharing the same data, a record of who added each thing, finding a
record from the top bar, and running on the web are **in** scope for this change (see
accounts.md).

## Success criteria

These are the acceptance tests for the product. Criterion 9 (a human uses it end to end
in a real browser, every section and action, in both modes, clean console) gates "done".
Criteria 10–15 cover signing in, shared data, search, the user menu and deployment (see
accounts.md).

1. Someone signs in with their email and password and lands on the dashboard, with sample
   data on every screen; signed out, they see only the sign-in screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each
   be added, found by searching, sorted, edited and deleted from their tables, and every
   change is still there after a refresh and after a restart. Deleting asks first. The
   reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's
   linked to.
4. Dragging a deal to another column on the pipeline changes its stage and its probability
   of close, and the deals list shows both. A card dropped anywhere in a column, including
   higher or lower in its own column, stays there after a refresh. The board's and the
   columns' totals and expected revenue change as soon as the card moves. A deal added in
   a column starts at that stage, and late deals stand out.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest
   first, and so does an entry for each change of stage. Follow-ups show on the dashboard
   as upcoming or overdue until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new
   follow-up.
7. Every screen is sharp, modern and professional, and follows the brand, in both light
   and dark mode. The dashboard is visually stunning, with a line chart, a bar chart and a
   visual of the pipeline.
8. The mode toggle is on every section. Switching to dark restyles every screen — tables,
   detail pages, the pipeline board, charts, dialogs and toasts — and the choice survives a
   refresh and a restart. Light stays the default for a fresh install, and light mode looks
   exactly as it did before the toggle existed. Dark-mode text meets the same contrast bar
   as light.
9. Before it's called done, someone has used it end to end in a real browser, the way a
   salesperson would: every section and every action above, each screen checked by eye in
   both light and dark mode, with no errors in the browser's console. Passing tests is
   necessary, but it isn't enough.
10. Signed out, every page shows the sign-in screen and every API route refuses; signed
    in, everything above works, and two people signed in see and change the same
    organizations, contacts and deals.
11. Every record and activity records who added it and who last changed it, and each
    record's page shows who added it.
12. The top-bar search finds an organization, a contact and a deal by part of its name, in
    any case, with the same results whether the data is in SQLite or Postgres.
13. The user menu's theme choice — light, dark or system — is remembered per browser and
    survives a refresh and a restart, and System follows the device's setting.
14. `npm run check` passes and never reaches Supabase, with or without the Supabase
    settings present, and every unit test runs in well under a second.
15. The built app runs as one web service the way Render runs it — the frontend and API
    from one service, tables created and sample data seeded on first start — signed in
    against Supabase.
