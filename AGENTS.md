# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of the whole product, with an index to the area files —
  read this first
- `docs/specs/`: the detailed spec, split by product area (one file each, e.g.
  `docs/specs/deals.md`). After `docs/spec.md`, read only the area files the current change
  touches. When a change affects an area, keep its file up to date in the same change, so
  `docs/specs/` always describes the product as it stands.
- `docs/STANDARDS.md`: how to write code in this repo — read before coding
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/changes/<branch name>/`: each change has its own folder, named after its branch,
  with an `intent.md` (what that change is for) and a `plan.md` (how it's built). Read only
  the current change's folder — the one matching the branch you're on. Older changes'
  folders are history; don't read them unless asked.

Update `docs/STATUS.md` when you finish a piece of work

## Checks

Run `npm run check` before you finish a change; it must pass. It runs, and fails if any
one fails: Prettier + ESLint and `ruff format` + `ruff check` (max cyclomatic complexity
15), `tsc` and `ty`, `gitleaks`, and the full test suite (unit coverage ≥ 80%, then the
end-to-end tests).

- `npm run check:quick` — the same checks without the end-to-end tests, for a faster loop.
- `npm run format` — fix formatting (Prettier + `ruff format`).

Fix what the checks find; don't weaken a rule to make them pass.

## Deploy

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.


