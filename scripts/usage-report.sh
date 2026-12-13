#!/usr/bin/env bash
# Report agent token usage from the local SQLite database. Reads stored data only: no LLM calls.
#   ./scripts/usage-report.sh [--run ID] [--agent NAME] [--model NAME] [--from YYYY-MM-DD]
#                             [--to YYYY-MM-DD] [--group-by agent|model|run] [--format text|csv]
# Other commands: ./scripts/usage-report.sh export [--out FILE], ./scripts/usage-report.sh backup FILE
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
case "${1:-}" in
  export | backup) exec python3 "$here/usage/usage.py" "$@" ;;
  *) exec python3 "$here/usage/usage.py" report "$@" ;;
esac
