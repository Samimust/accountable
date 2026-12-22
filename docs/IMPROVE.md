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
4. Record this change's review findings in the "Review findings" log of
   `docs/STATUS.md` as its own `### <branch> review pass` subsection (not buried
   in the build-log bullets), matching the existing entries: one short bullet per
   finding, each naming what the category was (e.g. a missing server-side guard,
   an error-handling gap, a contrast regression) so step 1 can scan categories
   across rounds and spot a repeat. Note whether each is a first occurrence or a
   repeat. Keep this log append-only — don't rewrite past rounds' entries.
5. Improve this file, so that the next round makes a better change. Keep this as
   the last step.
