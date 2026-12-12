#!/usr/bin/env bash
# Stop hook: check-only lint/format gate. Blocks stopping (exit 2) if checks fail.
# Exits 0 silently when tooling is absent.

root="${CLAUDE_PROJECT_DIR:-$(pwd)}"

if command -v jq >/dev/null 2>&1; then
  active="$(jq -r '.stop_hook_active // false')"
  [ "$active" = "true" ] && exit 0
fi

fail=""

if [ -x "$root/backend/gradlew" ]; then
  if ! out="$(cd "$root/backend" && ./gradlew --offline --quiet ktlintCheck detekt 2>&1)"; then
    fail="${fail}Backend (ktlint/detekt) failed:\n${out}\n\n"
  fi
fi

if [ -f "$root/frontend/package.json" ] && [ -d "$root/frontend/node_modules" ]; then
  cd "$root/frontend" || exit 0
  if command -v npm >/dev/null 2>&1 && grep -q '"lint"' package.json; then
    out="$(npm run --silent lint 2>&1)" || fail="${fail}Frontend lint failed:\n${out}\n\n"
  fi
  if [ -x node_modules/.bin/prettier ]; then
    out="$(node_modules/.bin/prettier --check . 2>&1)" || fail="${fail}Prettier check failed:\n${out}\n\n"
  fi
  if [ -f tsconfig.json ] && [ -x node_modules/.bin/tsc ]; then
    out="$(node_modules/.bin/tsc --noEmit 2>&1)" || fail="${fail}TypeScript check failed:\n${out}\n\n"
  fi
fi

if [ -n "$fail" ]; then
  printf '%b' "$fail" >&2
  exit 2
fi
exit 0
