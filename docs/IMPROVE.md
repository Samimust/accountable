# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person
   corrected and what the checks caught. Compare them against the findings logged
   for past changes (the "Review findings" section of `docs/STATUS.md`) — that log
   is how you tell a first occurrence from a repeat.
2. For a mistake that has happened twice, add the correction to AGENTS.md or
   docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make.
   Prefer the strongest form that fits: if a tool can catch it, add it to the
   checks; if code can enforce it (e.g. a server-side guard), that counts as
   codified and a doc rule is not also needed. A first occurrence gets recorded,
   not codified — don't add process for something that has happened once.
3. Remove anything out of date — stale criterion numbers, "not configured yet"
   notes, references to scope that has since changed, and the like. Cross-check the
   docs that describe the same thing (spec.md, STATUS.md, AGENTS.md, STANDARDS.md)
   so they don't contradict each other.
4. Record this change's review findings in `docs/STATUS.md` (one short entry per
   finding, with how it was resolved), so the next round can apply step 1.
5. Improve this file, so that the next round makes a better change. Keep this as
   the last step.
