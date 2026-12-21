# API

This file covers the JSON API and the recommended libraries and frontend data-fetching
approach that go with it. The tables and domain helpers behind the API are in
data-model.md; how the API authenticates each request and the user-stamp columns it writes
are in accounts.md.

## Authentication

- Every `/api` route except `/api/health` requires the signed-in user's Supabase **access
  token**, sent as a bearer token. The backend verifies it on every request by calling
  Supabase's `/auth/v1/user` and takes the user (id and email) from the response; it never
  trusts a user id in the body or query (accounts.md).
- A missing or rejected token returns **401**; the frontend treats 401 as signed out and
  returns to the sign-in screen.
- On create, the backend stamps `created_by` and `updated_by` with that user; on update it
  stamps `updated_by`. These are set server-side from the token, so they are not accepted
  as request fields.
- The test-only reset route (`POST /api/test/reset`) stays gated behind its environment
  flag as today; the e2e suite signs in with a fake user and never calls Supabase.

## Recommended libraries

Favour mature libraries over hand-rolled code (per tech stack). Proposed, not mandated:

- **Data tables**: TanStack Table (sorting, filtering/search) — headless, we style it to
  brand.
- **Charts**: Recharts (line, bar; funnel via a stacked/shaped bar or a dedicated funnel).
  Follow the `dataviz` skill for colours and layout.
- **Drag-and-drop board**: `@dnd-kit/core` + `@dnd-kit/sortable` — supports constrained
  columns and within-column sorting, which the board requires (see pipeline.md and
  Concerns 1–2).
- **Data fetching/cache**: TanStack Query — keeps board/dashboard totals fresh after
  mutations.
- **Forms/validation**: React Hook Form + Zod (client), mirroring Pydantic on the server.
- **Routing**: React Router.

## API (JSON over HTTP)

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
- `GET /api/dashboard` — returns all computed aggregates (see data-model.md) in one
  payload: monthly won deals & revenue (12 buckets), open pipeline total + expected
  revenue, funnel by stage, recent activity, follow-ups (upcoming/overdue).

**Search** (top bar):
- `GET /api/search?q=...` — finds organizations, contacts and deals whose name contains
  `q`, case-insensitively, grouped by kind, each result carrying enough to link to its
  detail page (id, kind, name). Case-folding is done in the query the backend builds so the
  results match on SQLite and Postgres alike (accounts.md, overview.md Concern 14). This is
  the top-bar search; the per-table `?search=` filters stay as they are.

**Meta**:
- `GET /api/meta/stages` — stages and their default probabilities (so the frontend doesn't
  hard-code them).

Validation errors return 422 (FastAPI default) with field detail. All timestamps
ISO-8601. **Money is integer USD cents** across the whole API (request and response); the
frontend converts to/from dollars only for display and input.

## Frontend data

- Data via TanStack Query; mutations invalidate the dashboard and board so totals stay
  correct (criteria 4 and 6).
