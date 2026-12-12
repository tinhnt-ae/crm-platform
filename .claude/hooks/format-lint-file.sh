#!/usr/bin/env bash
# PostToolUse hook: auto-format the edited file, then report remaining lint errors.
# Exits 0 silently when tooling is absent; exits 2 (feedback to Claude) on lint errors.

command -v jq >/dev/null 2>&1 || exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"
file="$(jq -r '.tool_input.file_path // empty')"
[ -n "$file" ] && [ -f "$file" ] || exit 0

case "$file" in
  "$root"/backend/*.kt|"$root"/backend/*.kts)
    [ -x "$root/backend/gradlew" ] || exit 0
    cd "$root/backend" || exit 0
    ./gradlew --offline --quiet ktlintFormat >/dev/null 2>&1
    if ! out="$(./gradlew --offline --quiet ktlintCheck detekt 2>&1)"; then
      printf 'Kotlin lint failed after editing %s:\n%s\n' "$file" "$out" >&2
      exit 2
    fi
    ;;
  "$root"/frontend/*.ts|"$root"/frontend/*.tsx|"$root"/frontend/*.js|"$root"/frontend/*.jsx|"$root"/frontend/*.json|"$root"/frontend/*.css)
    bin="$root/frontend/node_modules/.bin"
    [ -x "$bin/prettier" ] || exit 0
    "$bin/prettier" --write "$file" >/dev/null 2>&1
    case "$file" in
      *.ts|*.tsx|*.js|*.jsx)
        [ -x "$bin/eslint" ] || exit 0
        (cd "$root/frontend" && "$bin/eslint" --fix "$file" >/dev/null 2>&1)
        if ! out="$(cd "$root/frontend" && "$bin/eslint" "$file" 2>&1)"; then
          printf 'ESLint failed for %s:\n%s\n' "$file" "$out" >&2
          exit 2
        fi
        ;;
    esac
    ;;
esac
exit 0
