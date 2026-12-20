#!/bin/sh
# Stop hook: when the agent finishes a turn, run `npm run check:quick`.
# On failure, block once and feed the output back so the agent fixes it.
# The loop guard (stop_hook_active) means it blocks at most once in a row,
# so it can never loop forever: after one block the agent is free to stop.

set -u

input=$(cat)

# If this Stop is already the result of a previous block by this hook,
# do not block again — let the agent stop.
active=$(printf '%s' "$input" | jq -r '.stop_hook_active // false')
if [ "$active" = "true" ]; then
  exit 0
fi

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/../.." && pwd)
cd "$ROOT" || exit 0

# Run the quick checks, capturing output.
if output=$(npm run check:quick 2>&1); then
  # Passed — allow the agent to stop silently.
  exit 0
fi

# Failed — block once and hand the failure back to the agent.
reason="npm run check:quick failed. Fix these before stopping:

$output"

jq -n --arg reason "$reason" '{decision: "block", reason: $reason}'
exit 0
