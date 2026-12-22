# Testing

This file covers the test strategy across the three layers. The commands that run the
tests are in overview.md.

## Testing

Per tech stack (`npm test` runs all and needs nothing else running; tests use their own
SQLite databases, run with no internet, and never reach Supabase — overview.md Concern 12,
criterion 14). Every unit test runs in well under a second.

- **Backend (pytest)**: domain helpers (open/late/expected-revenue, 12-month bucketing
  with a frozen clock), probability rule on stage change, `stage_change` activity
  creation, delete-blocking payloads, CRUD and dashboard aggregates. Also: the token check
  (a request with no/invalid token is refused 401, a valid one resolves to a user) with
  Supabase's `/auth/v1/user` faked so no network call happens; `created_by` / `updated_by`
  stamped from that user on create and update, never from the body; and the top-bar search
  finding an organization, a contact and a deal by a case-insensitive substring on SQLite
  (the same query must hold on Postgres — Concern 14).
- **Frontend (Vitest)**: table (search/sort), delete-dialog copy from blocker payload,
  board totals recompute, chart data shaping, forms/validation, and the theme choice in
  the user menu (default is light; choosing light/dark/system is read back from storage;
  System resolves to the device's setting and follows a change to it). Also the sign-in
  gate (signed out shows the sign-in screen; a 401 from the API returns to it) and that the
  token is sent with requests.
- **e2e (Playwright + Chrome)**: the full walkthrough backing the criteria — it **signs in
  without anyone's real password and never touches Supabase** (the backend's token check
  and Supabase client are stubbed for the run, so sign-in and auth work offline, as they do
  for ui-check — criteria 1, 10, 14). The backend half of that stub is the gated
  `ACCOUNTABLE_FAKE_AUTH` env var (off by default, same discipline as
  `ACCOUNTABLE_ALLOW_RESET`): set only for the e2e/ui-check backend, it makes the token
  check accept any non-empty token as a fixed stand-in user with no network call. It must
  never run in deployment, so startup refuses to boot when it is set together with
  `DATABASE_URL` (see accounts.md). It then covers: start →
  dashboard with sample data; add/search/sort/edit/delete each record (incl. a blocked
  delete showing the right text); filter contacts by status; drag on the board (across
  columns and within a column) and confirm stage, probability and totals change and
  survive a refresh; log an activity + follow-up and see it in the timeline and dashboard;
  mark a deal Won and see the dashboard update; add a deal in a column; confirm late deals
  stand out; use the **top-bar search** to find an organization, a contact and a deal and
  open one; confirm a detail page shows **who added** the record; open the **user menu**,
  change the theme (incl. System) and confirm it takes effect and is still set after a
  reload (criteria 11–13); and **sign out**, landing back on the sign-in screen. Assert
  **no console errors**.
- Criterion 9's human walkthrough — every screen by eye in both modes — is a release gate
  on top of the automated suite, not replaced by it (Concern 9).
