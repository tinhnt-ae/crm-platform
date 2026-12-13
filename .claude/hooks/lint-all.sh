#!/usr/bin/env bash
# Stop hook: check-only lint/format gate. Blocks stopping (exit 2) if checks fail.
# Exits 0 silently when tooling is absent.

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"

# True when node exists and is at least v18 (older system nodes cannot run pnpm or prettier).
node_ok() {
  command -v node >/dev/null 2>&1 || return 1
  [ "$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 18 ]
}

# Make node reachable in non-interactive shells (nvm is not on PATH by default).
ensure_node() {
  node_ok && return 0
  [ -s "$HOME/.nvm/nvm.sh" ] || return 1
  # shellcheck disable=SC1091
  . "$HOME/.nvm/nvm.sh" --no-use >/dev/null 2>&1
  v="$(cat "$root/frontend/.nvmrc" 2>/dev/null)"
  nvm use "${v:-default}" >/dev/null 2>&1 || nvm use default >/dev/null 2>&1
  node_ok
}

if command -v jq >/dev/null 2>&1; then
  active="$(jq -r '.stop_hook_active // false')"
  [ "$active" = "true" ] && exit 0
fi

# Skip when no code file changed since the last passing run (chat-only or docs-only turns).
stamp="$root/.claude/usage/.lint-ok"
if [ -f "$stamp" ]; then
  changed="$(find "$root/backend/src" "$root/backend/build.gradle.kts" "$root/frontend/src" "$root/frontend/package.json" \
    -type f \( -name '*.kt' -o -name '*.kts' -o -name '*.ts' -o -name '*.tsx' -o -name '*.js' -o -name '*.jsx' -o -name '*.json' -o -name '*.css' \) \
    -newer "$stamp" -print -quit 2>/dev/null)"
  [ -z "$changed" ] && exit 0
fi

fail=""

if [ -x "$root/backend/gradlew" ]; then
  if ! out="$(cd "$root/backend" && ./gradlew --offline --quiet ktlintCheck detekt 2>&1)"; then
    fail="${fail}Backend (ktlint/detekt) failed:\n${out}\n\n"
  fi
fi

if [ -f "$root/frontend/package.json" ] && [ -d "$root/frontend/node_modules" ]; then
  if ensure_node; then
    cd "$root/frontend" || exit 2
    run_script() {
      if command -v pnpm >/dev/null 2>&1; then pnpm run --silent "$1"; else npm run --silent "$1"; fi
    }
    if grep -q '"lint"' package.json; then
      out="$(run_script lint 2>&1)" || fail="${fail}Frontend lint failed:\n${out}\n\n"
    fi
    if [ -x node_modules/.bin/prettier ]; then
      out="$(node_modules/.bin/prettier --check . 2>&1)" || fail="${fail}Prettier check failed:\n${out}\n\n"
    fi
    if [ -f tsconfig.json ] && grep -q '"typecheck"' package.json; then
      out="$(run_script typecheck 2>&1)" || fail="${fail}TypeScript check failed:\n${out}\n\n"
    fi
  else
    fail="${fail}Frontend checks were skipped: node was not found (install it or run nvm install; see frontend/.nvmrc).\n\n"
  fi
fi

if [ -n "$fail" ]; then
  printf '%b' "$fail" >&2
  exit 2
fi
mkdir -p "$(dirname "$stamp")" && touch "$stamp"
exit 0
