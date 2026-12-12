#!/usr/bin/env bash
# PostToolUse hook: auto-format the edited file, then report remaining lint errors.
# Exits 0 silently when tooling is absent; exits 2 (feedback to Claude) on lint errors.

command -v jq >/dev/null 2>&1 || exit 0

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"

# Make node reachable in non-interactive shells (nvm is not on PATH by default).
ensure_node() {
  command -v node >/dev/null 2>&1 && return 0
  [ -s "$HOME/.nvm/nvm.sh" ] || return 1
  # shellcheck disable=SC1091
  . "$HOME/.nvm/nvm.sh" --no-use >/dev/null 2>&1
  v="$(cat "$root/frontend/.nvmrc" 2>/dev/null)"
  nvm use "${v:-default}" >/dev/null 2>&1 || nvm use default >/dev/null 2>&1
  command -v node >/dev/null 2>&1
}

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
    if ! ensure_node; then
      printf 'Frontend format/lint skipped for %s: node was not found (see frontend/.nvmrc).\n' "$file" >&2
      exit 2
    fi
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
