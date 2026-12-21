# Plan: sign-in, search and a user menu

This builds the three pieces of the `multi-user` change — sign-in with a token check and the
who-added/who-last-changed stamp, the top-bar search, and the user menu with the theme — plus
the Render deployment. The work is split so each phase, and each part within a phase, touches a
disjoint set of files and could be handed to a different agent.

## Files that change

### Phase 1 — Sign-in & the database

**Part 1A — Backend auth & stamps** (one agent)

- `backend/auth.py` (new): verify the bearer token against Supabase `/auth/v1/user`, return the
  user (id + email); a 401 on missing/rejected token. A module-level seam so tests fake the
  lookup with no network. Reads `SUPABASE_URL` from env; absent ⇒ still importable for tests.
- `backend/db.py`: add `created_by` / `updated_by` text columns (no FK) to all four tables;
  teach `make_engine` to use `DATABASE_URL` (Postgres) when set, else SQLite as today.
- `backend/main.py`: a `require_user` dependency on every `/api` route except `/api/health`
  (and the existing gated `/api/test/reset`); stamp `created_by`+`updated_by` on create and
  `updated_by` on update, from the verified user, never the body.
- `backend/repo.py`, `backend/schemas.py`: thread the stamp columns through writes and detail
  reads; expose `created_by` on detail payloads; never accept the stamps as input fields.
- `backend/seed.py`: give seeded rows a fixed seed-user id for the stamps.
- `backend/config.py` (new, optional): small env reader for `SUPABASE_URL`, `DATABASE_URL`.

**Part 1B — Frontend sign-in gate** (one agent)

- `frontend/src/lib/supabase.ts` (new): Supabase client from `SUPABASE_URL` +
  `SUPABASE_PUBLISHABLE_KEY` (Vite env), exposing session + sign-in/out.
- `frontend/src/lib/auth.tsx` (new): auth context/provider; current user, initials, name.
- `frontend/src/lib/api.ts`: attach the access token as a bearer header; treat 401 as signed out.
- `frontend/src/pages/SignIn.tsx` (new): email/password screen, error message, brand styling.
- `frontend/src/main.tsx`: wrap the app in the auth provider; show `SignIn` until signed in.

### Phase 2 — Search

**Part 2A — Backend search** (one agent)

- `backend/main.py`: `GET /api/search?q=` (added in the auth-guarded block from 1A).
- `backend/repo.py`: a search query over organizations, contacts, deals by case-folded
  substring, grouped by kind, each with id/kind/name — folding done in the query, same on
  SQLite and Postgres.
- `backend/schemas.py`: the search-result response shape.

**Part 2B — Frontend search** (one agent)

- `frontend/src/lib/api.ts`: a `search(q)` call (header already added in 1B).
- `frontend/src/components/SearchBox.tsx` (new): the top-bar box, grouped results, links.
- `frontend/src/App.tsx`: mount the box in the shell top bar.

### Phase 3 — The user menu

**Part 3A — Menu & theme move** (one agent)

- `frontend/src/components/UserMenu.tsx` (new): menu under the initials; theme (light/dark/
  system) and sign out; initials/name from the auth context.
- `frontend/src/lib/theme.ts`: add a `system` option that follows the device and reacts to
  changes; keep per-browser persistence.
- `frontend/src/App.tsx`: replace the hard-coded `ThemeToggle` + `who` block with `UserMenu`.
- Remove `frontend/src/components/ThemeToggle.tsx` and its test once the menu owns the theme.

### Phase 4 — Deployment (small, after the above)

- `render.yaml` (new): one web service; build the Vite app and serve it plus the API; run
  create_all + seed on start; Supabase settings entered in Render, not in the file.
- `backend/main.py`: serve the built frontend (static files + SPA fallback) alongside `/api`.
- `README.md`, `docs/STATUS.md`: note the new env vars and the deploy.

## Order of work

1. **Phase 1 first.** 1A and 1B in parallel; they share only the token contract (bearer header
   in, 401 out). Everything downstream needs the auth guard and the stamp columns.
2. **Phase 2** once 1A's guarded-route block and 1B's token header exist. 2A and 2B in parallel.
3. **Phase 3** once 1B's auth context exists (the menu needs the user and sign-out).
4. **Phase 4** last: it depends on the whole backend running under Postgres and the built UI.
5. Update `docs/specs/*` and `docs/STATUS.md` in the same change as the code they describe.

## Risks

- **Tests must never reach Supabase.** The token lookup and the Supabase client must sit behind
  a seam that tests and e2e stub; CI has no secrets. `npm run check` must pass with `.env`
  absent (criterion 1).
- **One query, two databases.** Search case-folding must be built into the query (e.g. `lower()`
  on both sides), not a Postgres-only collation, so SQLite and Postgres agree (Concern 14).
- **System theme** must both resolve on load and react to the device changing while open.
- **Test speed:** every unit test stays well under a second — no real HTTP in the token check.
- **Render free plan:** create_all + seed at boot against a fresh Postgres must be idempotent and
  only seed when empty; migrations-on-start has no tool to fall back on.
- **Secrets hygiene:** `render.yaml` carries no Supabase values; gitleaks stays clean.

## Proof

**Unit — backend (pytest):**
- Token check: no/invalid token ⇒ 401; a valid token resolves to a user; Supabase
  `/auth/v1/user` faked, no network.
- Stamps: `created_by`/`updated_by` set from the token on create; `updated_by` on update;
  both ignored when sent in the body.
- Search: finds an organization, a contact and a deal by a case-insensitive substring on SQLite.

**Unit — frontend (Vitest):**
- Sign-in gate: signed out shows the sign-in screen; a 401 from the API returns to it.
- The access token is sent with API requests.
- User menu theme: default light; light/dark/system read back from storage; System resolves to
  the device setting and follows a change.

**End-to-end (Playwright, Supabase stubbed, no real password):**
- Signs in offline, lands on the dashboard; the whole existing walkthrough still passes.
- Top-bar search finds an organization, a contact and a deal and opens one.
- A detail page shows who added the record.
- The user menu changes the theme (including System) and it survives a reload; sign out returns
  to the sign-in screen. No console errors.
