# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what those documents say, with nothing missing and nothing extra. The spec is `docs/spec.md` (the summary and index) plus the area files under `docs/specs/`; check the change against the area files it touches.
- **Described in the spec:** flag any code that the spec — `docs/spec.md` and the area files under `docs/specs/` — doesn't describe. Behaviour the spec says nothing about belongs in the spec first, or shouldn't be there. Also flag a change that affects an area whose `docs/specs/` file wasn't kept up to date in the same change.
- **Follows STANDARDS.md:** the change meets the coding standards in `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.

