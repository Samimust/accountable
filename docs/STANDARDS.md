# STANDARDS.md

This file tells the coding agent how to write code in this repo.
Read it before every task. If a rule here conflicts with a direct
instruction from me in the current task, follow my instruction and say so.

## Principles

1. Correctness first, then clarity, then performance.
2. The simplest solution that meets the requirement wins.
3. Match the existing codebase. Consistency beats personal preference.
4. Make the smallest change that solves the problem. Do not refactor
   unrelated code in the same change.
5. Never guess. If a requirement is ambiguous, ask one specific question
   or state your assumption explicitly before coding.

## What I like

- Small, single-purpose functions (aim for under ~40 lines).
- Descriptive names: `retryCount`, not `rc`. Booleans read as questions
  (`isValid`, `hasAccess`).
- Early returns and guard clauses instead of deep nesting (max 3 levels).
- Explicit types on public interfaces; no implicit `any` or untyped
  public functions.
- Pure functions and immutable data where practical.
- Dependencies passed in, not hidden in globals or singletons.
- Errors handled at the right layer, with context
  (what failed, with which input, why).
- Comments that explain WHY, not WHAT. The code should show what.
- Tests next to the behavior they protect.
- Structured logging with levels, not print statements.
- Config via environment variables or config files, never hardcoded.

## What I won't accept

- Secrets, tokens, keys, or passwords in code, tests, logs, or commits.
- Swallowed errors: empty `catch`/`except`, or `except Exception: pass`.
- Dead code, commented-out code, or unresolved `TODO`s without an issue link.
- Copy-pasted blocks. Extract after the third repetition.
- Magic numbers and strings. Use named constants.
- New dependencies without a stated reason. Check whether the standard
  library or an existing dependency already does the job.
- Changes to public APIs, schemas, or migrations without calling them out.
- Disabling linters, type checks, or tests to make a build pass.
- Deleting or weakening a failing test instead of fixing the cause.
- SQL built by string concatenation. Use parameterized queries.
- Unvalidated external input (user, network, file, env).
- Invented APIs, flags, or library functions. If unsure it exists, check
  the docs or the source.
- Large unrelated diffs, mass reformatting, or renames mixed with logic changes.

## What good looks like

A good change:
- Does one thing and can be described in one sentence.
- Has a diff a reviewer can read in under 10 minutes.
- Includes tests: a happy path, edge cases (empty, null, boundary,
  large), and at least one failure path.
- Passes lint, format, type check, and the full test suite locally.
- Updates docs, README, or changelog when behavior changes.
- Leaves the code a little cleaner than it found it, within scope.

A good function:
- Has a clear name, a clear contract, and no surprising side effects.
- Fails loudly on invalid input rather than returning silent garbage.

## Style and structure

- Formatting and linting are configured and enforced by `npm run check`
  (Prettier + ESLint for `frontend/`, `ruff format` + `ruff check` for
  `backend/`, both capping cyclomatic complexity at 15), alongside the type
  checks (`tsc`, `ty`), `gitleaks` and the test suites. Run `npm run check`
  (or `npm run check:quick` for a faster loop) before finishing, and keep new
  code consistent with the style already in the file you're editing. Don't
  disable or weaken a rule to make the checks pass.
- Naming: Python (`backend/`) uses snake_case for functions, variables and
  modules, PascalCase for classes; TypeScript (`frontend/`) uses camelCase
  for variables and functions, PascalCase for types and React components.
- Layout: keep business logic separate from I/O (HTTP, DB, filesystem).
- Keep modules cohesive. No circular imports.
- Prefer composition over inheritance.

## Testing

- Write or update tests with every behavior change.
- Test behavior, not implementation details.
- Tests must be deterministic: no real network, no real clock, no
  randomness without a fixed seed.
- Bug fixes start with a failing test that reproduces the bug.
- Name tests by behavior: `returns_error_when_email_is_invalid`.

## Security and safety

- Validate and sanitize all inputs; encode all outputs.
- Apply least privilege for tokens, permissions, and file access.
- Never log personal data or credentials.
- Don't run destructive commands (`rm -rf`, `DROP`, force-push,
  data migrations) without my explicit approval.

## Performance

- Measure before optimizing. Don't add complexity for unproven gains.
- Avoid obvious traps: N+1 queries, unbounded loops, loading large
  data into memory, blocking calls in async code.

## Git and commits

- Small, focused commits in the imperative mood:
  `Fix race condition in session refresh`.
- Explain the why in the commit body when it isn't obvious.
- Never commit generated files, build artifacts, or `.env` files.
- Never rewrite shared history.

## How to work

1. Read the relevant code and existing patterns first.
2. For non-trivial tasks, state a short plan before editing.
3. Make the change, then run formatter, linter, type check, and tests.
4. Report back with: what changed, why, how you verified it, and any
   risks, assumptions, or follow-ups.
5. If you can't run something, say so. Never claim tests passed if
   you didn't run them.
6. If the task is bigger than expected, stop and tell me rather than
   expanding scope.

## Definition of done

- [ ] Requirement met and edge cases handled
- [ ] Tests added or updated and passing
- [ ] Lint, format, and type checks clean
- [ ] No secrets, debug output, or dead code
- [ ] Docs updated if behavior changed
- [ ] Summary of changes and risks provided
