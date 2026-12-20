# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section. The toggle lives in the
brand header and offers light or dark only — it does not read the device setting.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.
- A separate "reset to default" control: the toggle itself is the only switch.

## Decisions

Answers to questions raised while writing this intent:

- **Branch and folder.** The branch was renamed from the typo `drak-mode` to `dark-mode`,
  so it matches this folder and the feature name (per AGENTS.md).
- **Spec is updated in this change.** `docs/spec.md` today lists dark mode as out of scope
  (§1.12, Concern 10, and "Light mode only" throughout). This change moves dark mode into
  scope and updates those passages, so the spec stays authoritative. The brand skill
  already defines dark-mode surfaces (`#04232E` page, black panels, Sea Mist `#CDD8DB` ink)
  and says to lighten Sea Green and Marigold on dark; this change uses those values.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
