#!/bin/sh
# PreToolUse hook (Write|Edit|MultiEdit|NotebookEdit): block any edit whose
# target is a .env file (.env, .env.local, path/to/.env, …). Reads from .env
# are governed separately by the Read(./.env) permission deny rule.

set -u

input=$(cat)

path=$(printf '%s' "$input" | jq -r '.tool_input.file_path // .tool_input.notebook_path // ""')

# Match a basename of .env or .env.<something> anywhere in the path.
base=$(basename -- "$path")
case "$base" in
  .env | .env.*)
    jq -n --arg p "$path" '{
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: ("Editing environment files is blocked by a project hook: " + $p)
      }
    }'
    exit 0
    ;;
esac

# Not a .env file — allow (no output = default behavior).
exit 0
