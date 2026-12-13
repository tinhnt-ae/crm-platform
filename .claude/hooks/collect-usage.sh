#!/usr/bin/env bash
# Stop / SessionEnd hook: record agent token usage from the session transcripts into a local
# SQLite database (see docs/usage-tracking.md). Registered as an async hook, so it never blocks.
# Telemetry must never interrupt a session: this script always exits 0 and prints nothing.

root="${CLAUDE_PROJECT_DIR:-$(cd "$(dirname "$0")/../.." && pwd)}"
command -v python3 >/dev/null 2>&1 || exit 0

python3 "$root/scripts/usage/usage.py" collect >/dev/null 2>&1
exit 0
