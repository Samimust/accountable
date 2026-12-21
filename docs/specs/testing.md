# Testing

This file covers the test strategy across the three layers. The commands that run the
tests are in overview.md.

## Testing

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
