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
Business OS, including ERP. Today it is a complete sales CRM for one person, running on
their own computer — think of it as a private Salesforce that does the everyday CRM
essentials really well. It should feel sharp, modern and professional, and be a pleasure
to use.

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
10. **Scope discipline.** Several tempting features are explicitly out (auth, mobile
    layout, AI, integrations, other currencies, tags/custom fields, editable stages,
    import/export). Dark mode is **in** scope: the app ships light and dark, with a toggle
    in the header (see modes.md).
11. **Dark mode must stay in the tokens.** Both modes are driven by one set of colour
    tokens; there must be no per-component light/dark overrides scattered through the code.
    Light mode stays pixel-for-pixel as it is today apart from the new toggle, so the
    change is additive. Sea Green and Marigold are darkened for small text on white and
    lightened for small text on dark (Concern 8); charts, dialogs and toasts follow the
    mode too, and dark-mode text meets the same contrast bar as light (see modes.md and
    criterion 7).

## Who and where

- One salesperson, using Accountable on their own computer, every day. The rest of the
  sales team joins later.
- Runs fully locally, no internet needed to use it. Light or dark mode (see modes.md),
  laptop/desktop screen.
- Three documented commands (npm scripts at repo root): `npm run dev` (start),
  `npm test` (all tests), `npm run seed` (reset to sample data). Same on Mac, Linux,
  Windows.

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
┌────────────────────┐        JSON over HTTP        ┌──────────────────────┐
│  frontend/ (React)  │  ───────────────────────▶   │  backend/ (FastAPI)   │
│  Vite + TypeScript  │  ◀───────────────────────   │  SQLAlchemy Core      │
└────────────────────┘                              └──────────┬───────────┘
                                                                │
                                                      ┌─────────▼─────────┐
                                                      │  SQLite file      │
                                                      │  accountable.db   │
                                                      └───────────────────┘
```

- **Backend** (`backend/`): Python 3.12, uv, FastAPI. SQLAlchemy **Core** (no raw SQL, no
  ORM models required). SQLite local file. Serves a JSON API. Seeds sample data when the
  DB is new. Pydantic schemas for request/response validation.
- **Frontend** (`frontend/`, npm workspace): React + TypeScript + Vite. Gets all data
  from the backend API. Light and dark mode, chosen by a header toggle (see modes.md).
- **e2e** (`e2e/`): Playwright Test against real Google Chrome; starts the app itself.
- Repo root: `package.json` (scripts + `frontend/` workspace), `pyproject.toml` +
  `uv.lock`.

## Frontend shell

- **Shell**: left nav (Dashboard, Organizations, Contacts, Deals, Pipeline), brand header.
  The header holds the **light/dark mode toggle** (see modes.md); it shows on every section.

The per-section frontend structure (the reusable table, the detail pages, the board, the
dashboard charts) is described in each area file, and the data-fetching approach in api.md.

## Running & resetting

- `npm run dev` — backend + frontend together.
- `npm run seed` — reset DB to sample data (also auto-seeds a new DB on first start).
- `npm test` — backend + frontend + e2e.
- `docs/STATUS.md` carries the authoritative run instructions once they work.

### Persistence & reset

- Every change persists: present after browser refresh and after restart (SQLite file on
  disk).
- `npm run seed` resets the database to the sample data.
- A brand-new database is auto-seeded with sample data on first start.

### Sample data

Realistic, generated relative to today so every screen looks alive on first run:
organizations across several industries; contacts at every status; deals at every stage
including some won and lost over past months, some expected to close ahead, and a few
running late; activities with some follow-ups due soon and some overdue.

## Explicitly out of scope

Sign-in / accounts / multi-user; phone/mobile layout; AI features;
email/calendar/phone integrations; non-USD currencies; reports beyond the dashboard;
tags/custom fields; editing the pipeline stages; import/export. Sign-in, several people
sharing the same data, a record of who did what, and making Accountable available beyond
the computer it runs on are for later.

## Success criteria

These are the acceptance tests for the product. Criterion 9 (a human uses it end to end
in a real browser, every section and action, in both modes, clean console) gates "done".

1. Someone non-technical can start Accountable with the one documented command, open it
   in a browser and land on the dashboard, with sample data on every screen.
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
