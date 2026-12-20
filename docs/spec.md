# Accountable — Specification

This document describes Accountable as it stands today: a single-user sales CRM that
runs locally. It is the authoritative description of the product and the contract for
the build. The stack is in `docs/TECH_STACK.md`; the look follows the brand skill
(`.claude/skills/brand`).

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
    in the header (see §1.14 and §2.7).
11. **Dark mode must stay in the tokens.** Both modes are driven by one set of colour
    tokens; there must be no per-component light/dark overrides scattered through the code.
    Light mode stays pixel-for-pixel as it is today apart from the new toggle, so the
    change is additive. Sea Green and Marigold are darkened for small text on white and
    lightened for small text on dark (Concern 8); charts, dialogs and toasts follow the
    mode too, and dark-mode text meets the same contrast bar as light (§1.13, criterion 7).

---

## 1. Requirements

### 1.1 Who and where

- One salesperson, using Accountable on their own computer, every day. The rest of the
  sales team joins later.
- Runs fully locally, no internet needed to use it. Light or dark mode (§1.14),
  laptop/desktop screen.
- Three documented commands (npm scripts at repo root): `npm run dev` (start),
  `npm test` (all tests), `npm run seed` (reset to sample data). Same on Mac, Linux,
  Windows.

### 1.2 The five sections

| Section | Purpose |
|---|---|
| **Dashboard** (landing) | Sales at a glance: revenue/deals won over trailing 12 months, open pipeline + expected revenue, a sales funnel, recent activity, upcoming/overdue follow-ups. Must include a line chart, a bar chart and a pipeline visual. |
| **Organizations** | Companies we do business with. Table + detail page (contacts and deals). |
| **Contacts** | People (leads, qualified, customers), filterable by status. Table + detail page (organization, timeline). |
| **Deals** | Potential sales with stage, value, close date. Table (late deals stand out) + detail page (details, timeline). |
| **Pipeline** | Board of deal cards, one column per open stage. Drag to re-stage or reorder; totals update live. |

The dashboard's deals-won and revenue-won figures are bucketed by each deal's actual
close date over the trailing 12 months. Open pipeline and expected revenue sum each open
deal's value times its probability of close. The funnel shows how much value reaches each
stage. A deal still open after its expected close date stands out, in the deals table and
on its pipeline card. The dashboard must be visually stunning; which figures each chart
shows, and how, is the designer's call within these requirements.

### 1.3 Record kinds

**Organization** — `name`, `website`, `industry`, `notes`. Has many contacts and many
deals.

**Contact** — `name`, `email`, `phone`, `job_title`, `organization` (belongs to one),
`status` ∈ {lead, qualified, customer}. A "lead" is just a contact with lead status;
there's no separate leads list.

**Deal** — `name`, `organization`, `primary_contact`, `stage` ∈ {New, Qualified,
Proposal, Negotiation, Won, Lost}, `value` (USD), `probability` (% of close), `close_date`
(expected or, once closed, actual). Each stage has a default probability (below). A deal
is **late** when it is still open and its `close_date` is strictly before today; a deal
with no `close_date` is never late. No grace period.

**Activity** — `type` ∈ {note, call, email} (plus an internal `stage_change` type, §2.3),
relates to a contact **or** a deal, `description`, `happened_at` (when it happened),
optional `follow_up_date`, optional `follow_up_done`. A follow-up is upcoming/overdue
purely by `follow_up_date` vs. today, independent of `happened_at`.

### 1.4 Stage probabilities

| Stage | Default probability | Open? |
|---|---|---|
| New | 10% | open |
| Qualified | 25% | open |
| Proposal | 50% | open |
| Negotiation | 75% | open |
| Won | 100% | terminal |
| Lost | 0% | terminal |

Moving a deal to a stage sets its probability to that stage's default **unless** the
probability was set by hand, in which case the manual value is kept until the stage
changes again. (On a stage change, the new stage's default always wins and the manual
flag clears.)

### 1.5 Behaviour on every table

- Search box, click-to-sort column headers, "add new" action, and edit + delete per row.
  Adding a record from a table is how a new deal, lead or customer is created.
- **Delete asks first.** The dialog says what will happen to linked records.
- **Delete is blocked while links remain.** An organization with any contacts or deals,
  or a contact with any deals or activities, cannot be deleted. The dialog names the
  blockers and asks the user to reassign or delete those first. Nothing is cascaded or
  silently detached.
  - A deal with activities **can** be deleted; deleting a deal removes its own
    activities. *(This is the one cascade allowed by omission; if unwanted, treat a deal's
    activities as blockers too — flagged as a small decision.)*

### 1.6 Activities, timelines, follow-ups

- From any contact or deal, log an activity (note/call/email) with an optional follow-up
  date. Activities can be edited and deleted.
- A follow-up shows on the dashboard as a task until marked done.
- When a deal moves stage (including to Won/Lost), an entry like "Moved from Proposal to
  Negotiation" appears automatically in its timeline and in the dashboard's recent
  activity.
- Timelines and recent activity order by `happened_at` newest first, with `created_at` as
  tiebreaker.

### 1.7 Pipeline board

- One column per **open** stage: New, Qualified, Proposal, Negotiation. Won and Lost are
  **not** columns.
- Drag a card to another column → change the deal's stage (and its probability, per
  §1.4). Drag within a column → change its place. A card stays exactly where it's dropped,
  across refresh and restart.
- Add a new deal straight into a column; it starts at that stage.
- Board shows total value and expected revenue of open deals; each column shows its own.
  Totals update the moment a card moves.
- Won/Lost are set from a deal's page or row, not by dragging.

### 1.8 Expected revenue & totals

- **Expected revenue** and **pipeline totals** cover **open deals only** (New–Negotiation):
  Σ(value × probability).
- **Won** deals count only in "revenue won" on the dashboard.
- **Lost** deals count toward nothing.

### 1.9 Dashboard window

- Deals-won and revenue-won charts span the **trailing 12 months**, bucketed by each
  deal's **actual close date**.

### 1.10 Sample data

Realistic, generated relative to today so every screen looks alive on first run:
organizations across several industries; contacts at every status; deals at every stage
including some won and lost over past months, some expected to close ahead, and a few
running late; activities with some follow-ups due soon and some overdue.

### 1.11 Persistence & reset

- Every change persists: present after browser refresh and after restart (SQLite file on
  disk).
- `npm run seed` resets the database to the sample data.
- A brand-new database is auto-seeded with sample data on first start.

### 1.12 Explicitly out of scope

Sign-in / accounts / multi-user; phone/mobile layout; AI features;
email/calendar/phone integrations; non-USD currencies; reports beyond the dashboard;
tags/custom fields; editing the pipeline stages; import/export. Sign-in, several people
sharing the same data, a record of who did what, and making Accountable available beyond
the computer it runs on are for later.

### 1.13 Success criteria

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

### 1.14 Light and dark mode

- The app has two modes, **light** and **dark**. Light is the default for a fresh install.
- A **toggle in the header** switches between them. It is on every section, so the mode can
  be changed from any screen. It offers light or dark only; it does **not** follow the
  device's own dark-mode setting.
- The chosen mode persists in the browser and survives a refresh and a restart, the same as
  the rest of the app's state. (It is a per-browser preference, not server data, so
  `npm run seed` does not touch it.)
- Switching mode restyles the whole app — the shell and nav, tables, detail pages, the
  pipeline board, charts, dialogs and toasts — with no screen left in the other mode.
- Light mode looks exactly as it does today apart from the toggle; dark mode is the only
  addition. Dark-mode text meets the same contrast bar as light (§1.13, criterion 7).

---

## 2. Design

### 2.1 Architecture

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
  from the backend API. Light and dark mode, chosen by a header toggle (§1.14, §2.7).
- **e2e** (`e2e/`): Playwright Test against real Google Chrome; starts the app itself.
- Repo root: `package.json` (scripts + `frontend/` workspace), `pyproject.toml` +
  `uv.lock`.

### 2.2 Recommended libraries

Favour mature libraries over hand-rolled code (per tech stack). Proposed, not mandated:

- **Data tables**: TanStack Table (sorting, filtering/search) — headless, we style it to
  brand.
- **Charts**: Recharts (line, bar; funnel via a stacked/shaped bar or a dedicated funnel).
  Follow the `dataviz` skill for colours and layout.
- **Drag-and-drop board**: `@dnd-kit/core` + `@dnd-kit/sortable` — supports constrained
  columns and within-column sorting, which the board requires (§1.7, Concern 1–2).
- **Data fetching/cache**: TanStack Query — keeps board/dashboard totals fresh after
  mutations.
- **Forms/validation**: React Hook Form + Zod (client), mirroring Pydantic on the server.
- **Routing**: React Router.

### 2.3 Data model (SQLite via SQLAlchemy Core)

Tables (snake_case; all have `id` integer PK, `created_at`, `updated_at` timestamps):

**organizations**
| column | type | notes |
|---|---|---|
| name | text, required | |
| website | text | |
| industry | text | |
| notes | text | |

**contacts**
| column | type | notes |
|---|---|---|
| name | text, required | |
| email | text | |
| phone | text | |
| job_title | text | |
| organization_id | FK → organizations | required |
| status | text | lead \| qualified \| customer |

**deals**
| column | type | notes |
|---|---|---|
| name | text, required | |
| organization_id | FK → organizations | required |
| primary_contact_id | FK → contacts | required; contact should belong to the org |
| stage | text | New \| Qualified \| Proposal \| Negotiation \| Won \| Lost |
| value | integer (USD cents) | money is stored as integer cents everywhere; format to dollars at the edges |
| probability | integer 0–100 | |
| probability_is_manual | boolean | default false; cleared on stage change (Concern 3) |
| close_date | date, nullable | expected or actual; null ⇒ never late |
| board_position | numeric/float | ordering key within a stage column (Concern 1) |

**activities**
| column | type | notes |
|---|---|---|
| type | text | note \| call \| email \| stage_change (last is internal, §Concern 5) |
| contact_id | FK → contacts, nullable | exactly one of contact_id / deal_id set |
| deal_id | FK → deals, nullable | |
| description | text | |
| happened_at | datetime | ordering key, newest first |
| follow_up_date | date, nullable | |
| follow_up_done | boolean | default false |

Notes:
- **Stage changes are activities** of `type = stage_change`, attached to the deal, with
  `description` = "Moved from X to Y". This makes each timeline and the recent-activity
  feed one ordered query (Concern 5). `stage_change` activities never carry follow-ups and
  aren't user-editable.
- `board_position` is a sort key within a stage. A float (or gap-based integer) lets a
  card be inserted between two others without renumbering everything; renormalise if gaps
  get tight.
- Enumerations (status, stage, type) are validated in Pydantic and kept as text in SQLite.

### 2.4 Shared domain helpers (single source of truth)

To keep the board and dashboard consistent (Concern 6), one backend module computes:
- `is_open(stage)`, `is_late(deal, today)`, `stage_default_probability(stage)`.
- `expected_revenue(deals)` = Σ value×probability/100 over **open** deals (value in cents;
  use integer/rounded arithmetic so results stay in whole cents).
- Dashboard aggregates: won deals & revenue bucketed by `close_date` month over the
  trailing 12 months; funnel value per stage; recent activity; follow-ups
  upcoming/overdue.

"Today" is a single injectable function so tests can freeze the clock (Concern 4).

### 2.5 API (JSON over HTTP)

REST-ish, all under `/api`. Representative endpoints:

**Organizations / Contacts / Deals / Activities** — standard CRUD:
- `GET /api/{resource}` — list (supports `?search=` and `?sort=` where the table needs it;
  contacts also `?status=`).
- `GET /api/{resource}/{id}` — one record, with linked records for detail pages (e.g. an
  org returns its contacts and deals; a deal/contact returns its timeline).
- `POST /api/{resource}` — create.
- `PATCH /api/{resource}/{id}` — update (deal stage changes here trigger probability rules
  + a `stage_change` activity).
- `DELETE /api/{resource}/{id}` — delete; **blocked** with a structured payload when linked
  records remain:
  ```json
  { "error": "has_linked_records",
    "blockers": [ { "type": "contacts", "count": 3 },
                  { "type": "deals", "count": 2 } ] }
  ```
  returned with HTTP 409 so the UI can render the exact dialog text (Concern 7).

**Deal stage / board**:
- `PATCH /api/deals/{id}` with `{ "stage": "..." }` — re-stages, applies probability rule,
  writes a `stage_change` activity. Also used for Won/Lost from a page/row.
- `PATCH /api/deals/{id}` with `{ "board_position": ..., "stage": ... }` — reorder/move on
  the board; persists position (Concern 1). The board may send a small batch of positions
  after a drop.

**Dashboard**:
- `GET /api/dashboard` — returns all computed aggregates (§2.4) in one payload: monthly won
  deals & revenue (12 buckets), open pipeline total + expected revenue, funnel by stage,
  recent activity, follow-ups (upcoming/overdue).

**Meta**:
- `GET /api/meta/stages` — stages and their default probabilities (so the frontend doesn't
  hard-code them).

Validation errors return 422 (FastAPI default) with field detail. All timestamps
ISO-8601. **Money is integer USD cents** across the whole API (request and response); the
frontend converts to/from dollars only for display and input.

### 2.6 Frontend structure

- **Shell**: left nav (Dashboard, Organizations, Contacts, Deals, Pipeline), brand header.
  The header holds the **light/dark mode toggle** (§1.14, §2.7); it shows on every section.
- **Reusable table component** wrapping TanStack Table: search, sortable headers, add
  button, row edit/delete, and a delete-confirm dialog that reads the 409 blocker payload.
- **Detail pages** for org / contact / deal, each showing linked records and (contact,
  deal) a timeline. "Log activity" and "change stage"/"mark Won/Lost" live here.
- **Pipeline board**: four columns, dnd-kit sortable; per-column and board totals from the
  same helper the backend uses (the board reads `expected_revenue` semantics from the API,
  recomputing optimistically on drop and reconciling with the server). Late cards are
  visibly marked.
- **Dashboard**: line chart (revenue won, 12 months), bar chart (deals won per month, or
  pipeline value per stage), funnel visual, recent-activity list, follow-ups list. Follows
  the `dataviz` skill for chart design.
- Data via TanStack Query; mutations invalidate the dashboard and board so totals stay
  correct (criteria 4 and 6).

### 2.7 Brand application (light and dark mode)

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
  `data-theme` / class that the toggle flips). Components read tokens only — no component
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

### 2.8 Testing

Per tech stack (`npm test` runs all and needs nothing else running; tests use their own
DB):

- **Backend (pytest)**: domain helpers (open/late/expected-revenue, 12-month bucketing
  with a frozen clock), probability rule on stage change, `stage_change` activity
  creation, delete-blocking payloads, CRUD and dashboard aggregates.
- **Frontend (Vitest)**: table (search/sort), delete-dialog copy from blocker payload,
  board totals recompute, chart data shaping, forms/validation, and the mode toggle
  (default is light, toggling flips the theme token, the choice is read back from storage).
- **e2e (Playwright + Chrome)**: the full walkthrough backing criteria 1–9 — start →
  dashboard with sample data; add/search/sort/edit/delete each record (incl. a blocked
  delete showing the right text); filter contacts by status; drag on the board (across
  columns and within a column) and confirm stage, probability and totals change and
  survive a refresh; log an activity + follow-up and see it in the timeline and dashboard;
  mark a deal Won and see the dashboard update; add a deal in a column; confirm late deals
  stand out; **toggle dark mode and confirm it takes effect and is still set after a
  reload** (criterion 8). Assert **no console errors**.
- Criterion 9's human walkthrough — every screen by eye in both modes — is a release gate
  on top of the automated suite, not replaced by it (Concern 9).

### 2.9 Running & resetting

- `npm run dev` — backend + frontend together.
- `npm run seed` — reset DB to sample data (also auto-seeds a new DB on first start).
- `npm test` — backend + frontend + e2e.
- `docs/STATUS.md` carries the authoritative run instructions once they work.
