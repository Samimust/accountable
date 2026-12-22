# Accounts, sign-in, search & deployment

This file covers the parts that make Accountable a shared, signed-in app: who can use it
and how they sign in, how the backend authenticates every request, the who-added /
who-last-changed stamp on every record, the top-bar search, the user menu, and how the
app is deployed. The record tables that carry the stamp columns are in data-model.md; the
request-level auth rule is also summarised in api.md; the theme choices in the menu are in
modes.md.

## Who can use it

A small sales team shares one Accountable. Everyone signs in and works on the same
organizations, contacts, deals and activities — there are no separate per-person
workspaces. Roles and permissions are out of scope for now: anyone signed in can do
everything.

Accounts are created and managed in the Supabase dashboard; there is **no sign-up page**
in the app, and no password reset, magic links or social sign-in. There is likewise no
self-service account management inside Accountable.

## Signing in

- Sign-in uses **Supabase Auth** with an email and password.
- Signed out, every page shows the **sign-in screen** (email, password, a sign-in
  button, and a plain message on a bad email or password), and the app shows nothing else
  until sign-in succeeds. There is no way past it from inside the app.
- The browser holds only the Supabase **publishable key** (`SUPABASE_PUBLISHABLE_KEY`),
  which is safe to ship to the browser; it never holds any secret. Supabase stores the
  session in the browser so a reload keeps you signed in until the session expires or you
  sign out.
- Signing in follows the brand like every other screen, in both light and dark mode.

## The token check on every request

- Every `/api` request carries the signed-in user's Supabase **access token**.
- The backend verifies the token on **every request** by calling Supabase's
  `/auth/v1/user` with it and taking the user (the Supabase user id, a UUID, and the
  email) from Supabase's response. It never trusts a user id sent in the request body or
  query.
- A request with no token, or one Supabase **rejects** (Supabase answers 401/403), is
  refused with **401**; the frontend treats a 401 as "signed out" and returns to the
  sign-in screen.
- A request Supabase could **not give a verdict on** — a timeout, a network error, a
  5xx or 429, or an unreadable body — is refused with **503**, never 401. The frontend
  signs out only on 401, so a transient Supabase outage keeps everyone's session and the
  request can be retried; it does not sign the whole team out.
- There is **no local JWT verification** and no JWT library or signing secret in the app's
  configuration — only the Supabase URL and publishable key, which are not secrets.
- The health check (`/api/health`) stays open so the platform can probe it without a
  token. The test-only reset route stays gated as it is today (see api.md).

### Test-only offline auth

The e2e suite and `ui-check` sign in without reaching Supabase. When
`ACCOUNTABLE_FAKE_AUTH` is set, the token check skips the network and resolves any
non-empty bearer token to one fixed stand-in user (an empty token is still 401). It is
**off by default** and follows the same discipline as `ACCOUNTABLE_ALLOW_RESET`. Because
it accepts any token, it must never run in deployment: startup **refuses to boot** if
`ACCOUNTABLE_FAKE_AUTH` is set while `DATABASE_URL` (a Postgres deployment) is also set.
See testing.md.

## Who added / who last changed

- Every organization, contact, deal and activity records **who added it** and **who last
  changed it**: two columns holding the Supabase user id (a UUID) as plain text, with no
  foreign key, so the same columns work on Postgres and SQLite (see data-model.md).
- On create, both are set to the user the request's token resolves to. On update,
  who-last-changed is set to that user. The values come from the verified token, never
  from the request body.
- Each record's detail page shows **who added it** (criterion 3). Because there is no
  users table mirroring Supabase, the app shows the signed-in person's own name for their
  own records and a short, stable label derived from the user id otherwise; it does not
  look names up in Supabase per record.

## Top-bar search

- A **search box in the top bar**, on every section, finds any **organization, contact or
  deal** by part of its name. Results group by kind and link to each record's detail page.
- Search **ignores case** and matches a substring of the name. It must behave the same on
  SQLite and Postgres, so it does not rely on a database-specific case or collation
  feature; case-folding is done consistently in the query the backend builds.
- This global search is separate from, and does not replace, the per-table search box on
  each records table (see records.md).

## The user menu

A menu opens under **your initials** at the end of the shell. It holds:

- **Theme** — light, dark or system; the choice persists per browser and System follows
  the device's setting (see modes.md). This replaces the old light/dark button in the
  header.
- **Sign out** — ends the Supabase session and returns to the sign-in screen.

The initials and the name shown are the signed-in user's, taken from the session; no
person's name is hard-coded in the shell.

## Settings & secrets

- Settings live in `.env`: `DATABASE_URL` (the Supabase Postgres connection),
  `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. None is a signing secret.
- The tests and CI need **no** Supabase settings and never reach Supabase: `npm run check`
  passes with or without the settings present (criterion 1).

## Deployment

- Accountable deploys to **Render's free plan** as **one web service**: FastAPI serves the
  built frontend (the static Vite build) **and** the JSON API from the same service, and
  answers at its `onrender.com` address.
- On start the service creates the tables from the SQLAlchemy metadata and seeds the
  sample data when the database is empty — the same `create_all` + auto-seed approach used
  locally, run here against Supabase Postgres (see data-model.md). There is no separate
  migration tool. `create_all` also reconciles a table that already exists with the
  metadata: it adds any **new nullable column** the table is missing (an `ALTER TABLE …
  ADD COLUMN`), so a database created before the who-added / who-last-changed columns
  existed keeps working after an upgrade rather than failing with "no such column". It is
  a convenience for simple additive changes, not a migration tool; a non-additive change
  still needs one.
- A **`render.yaml`** at the repo root describes the service. The Supabase settings are
  entered in Render's own configuration, **not** written into `render.yaml` or committed to
  the repo. Its build installs the backend (`uv`) and the frontend (`npm`), then builds the
  Vite app; its start command runs uvicorn (`backend.main:app`), which serves the built
  frontend under the SPA fallback and the API under `/api`. Table creation and empty-database
  seeding happen on the service's startup, so a fresh Supabase Postgres is ready before the
  first request and restarts are idempotent.
- The browser only ever sees `VITE_`-prefixed variables. The build therefore **maps** the
  project's `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` onto `VITE_SUPABASE_URL` /
  `VITE_SUPABASE_PUBLISHABLE_KEY` at build time; the running backend keeps reading the
  unprefixed `SUPABASE_URL` and `DATABASE_URL`.
- Using Accountable now needs an internet connection, because the data and sign-in live on
  Supabase. The tests still run with no internet.

## Not in this change

- Roles and permissions (everyone can do everything).
- A sign-up page, password reset, magic links or social sign-in.
- Moving the existing local SQLite data into Supabase; Supabase starts from the seeded
  sample data.
