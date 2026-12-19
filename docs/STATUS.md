# Status

## Where we are

Planning. No code written yet.

- `docs/intent.md` is complete and settled: scope, the five sections, four record kinds, sample data, constraints and success criteria, plus a **Decisions** section resolving the open ambiguities (stage probabilities, pipeline columns, expected-revenue accounting, late-deal rule, activity ordering, deletion policy, dashboard window).
- `docs/TECH_STACK.md` defines the stack (left as-is).
- `docs/spec.md` is written: MVP requirements and design, with concerns listed at the top and a suggested build order.
- `docs/mockups/` holds three dashboard + pipeline mockups (`mockup-a/b/c.html`) with a Playwright screenshot of each (`.png`), following `spec.md` and the brand skill. **Mockup A is the chosen direction**: its funnel is drawn as a true tapering funnel, and the Pipeline board lives in its own view (not on the Dashboard).

## Done

- Interviewed on `intent.md` and recorded the answers there.
- Wrote `docs/spec.md` from `intent.md`, the tech stack and the brand skill.
- Made three dashboard + pipeline mockups in `docs/mockups/`, each screenshotted with Playwright.

## Next

- Scaffold the repo per `docs/TECH_STACK.md`: root `package.json` with the `frontend/` npm workspace, `backend/` (FastAPI + uv), and `e2e/`.
- Backend: SQLAlchemy Core schema for the four records, JSON API, SQLite with sample-data seeding on a new database.
- Frontend: React + Vite, the five sections.
- Tests: Vitest, pytest, Playwright.

## How to run the app

Not runnable yet — nothing scaffolded. The intended commands (from `docs/TECH_STACK.md`) are `npm run dev`, `npm test` and `npm run seed`; this section will carry the real instructions once they work.
