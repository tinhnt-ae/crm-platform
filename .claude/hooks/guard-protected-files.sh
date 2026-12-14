#!/usr/bin/env bash
# PreToolUse hook (Edit/Write/MultiEdit): blocks edits that the project rules forbid.
# - A Flyway migration that is already on main: it has been applied, so add a new V<n>__ file instead.
# - frontend/src/lib/api/schema.d.ts: generated; regenerate it with `pnpm generate:api`.
# Exits 2 (block, reason to Claude) on a violation and 0 otherwise. Covers the edit tools only:
# a shell command can still change these files, so this is a guard against mistakes, not a sandbox.

command -v jq >/dev/null 2>&1 || exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
file="$(jq -r '.tool_input.file_path // empty')"
[ -n "$file" ] || exit 0

case "$file" in
  /*) ;;
  *) file="$root/$file" ;;
esac
rel="${file#"$root"/}"

block() {
  echo "Blocked by guard-protected-files hook: $1" >&2
  exit 2
}

case "$rel" in
  frontend/src/lib/api/schema.d.ts)
    block "$rel is generated. Change the backend API, then run \`pnpm generate:api\` in frontend/ with the backend running."
    ;;
  backend/src/main/resources/db/migration/*.sql)
    command -v git >/dev/null 2>&1 || exit 0
    base=""
    for ref in origin/main main; do
      if git -C "$root" rev-parse --verify --quiet "$ref" >/dev/null; then
        base="$ref"
        break
      fi
    done
    [ -n "$base" ] || exit 0
    if git -C "$root" cat-file -e "$base:$rel" 2>/dev/null; then
      block "$rel is already on $base, so it has been applied. Never edit an applied migration; add a new V<n>__<name>.sql instead."
    fi
    ;;
esac
exit 0
