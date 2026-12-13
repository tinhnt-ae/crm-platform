#!/usr/bin/env bash
# Run one benchmark condition as a whole headless Claude Code session in a fresh set-2 worktree.
# Usage: scripts/benchmark/run_session.sh <A|B|C> <n>
# Writes docs/benchmark/runs/set2-session-<cond>-<n>.json (claude's JSON result: cost, usage, final text)
# and the session id next to it, so usage can be read with scripts/usage-report.sh --run <id>.
set -euo pipefail
cond="${1:?A|B|C}"; n="${2:?run number}"
repo="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
name="session-$cond-$n"
wt="$(BENCH_SET=2 "$repo/scripts/benchmark/setup.sh" "$name" 2>/dev/null | tail -1)"
wt="$(cd "$wt" && pwd)"
# The Stop lint gate would fire in the benchmark worktree (frontend is symlinked) and distort the final answer.
python3 - "$wt/.claude/settings.json" <<'PY'
import json, sys
p = sys.argv[1]
s = json.load(open(p))
for event, groups in s.get("hooks", {}).items():
  for g in groups:
    g["hooks"] = [h for h in g["hooks"] if "lint-all.sh" not in h.get("command", "")]
json.dump(s, open(p, "w"), indent=2)
PY
sid="$(python3 -c 'import uuid;print(uuid.uuid4())')"

common='Review one commit of a Kotlin/Spring Boot CRM backend. Do not modify any file. Work only inside the current directory; do not read or list any path outside it. The commit under review is HEAD, "feat(customer): search customers by name or email" (see it with `git diff 05ac4e1..HEAD`). Review it for correctness and for violations of CLAUDE.md and .claude/rules/. Final answer: one finding per line, exactly as `- File.kt:LINE [severity] what is wrong`, severity high/medium/low, no other bullet lists.'
case "$cond" in
  A) prompt="$common Follow steps 5 and 6 of .claude/skills/implement-feature/SKILL.md (pre-review verification, then code review) with the pre-review-verifier and code-reviewer subagents. There is no approved Task Definition: derive the acceptance criteria from the commit message and the existing customer tests, and treat tests as already green. Merge the findings of both subagents into the final answer." ;;
  B) prompt="$common Do not spawn any subagent; review it yourself." ;;
  C) prompt="$common Use only the code-reviewer subagent for the review, and report its findings." ;;
  *) echo "unknown condition" >&2; exit 1 ;;
esac

out="$repo/docs/benchmark/runs/set2-session-$cond-$n"
cd "$wt"
claude -p "$prompt" --session-id "$sid" --model claude-sonnet-5-5 --output-format json \
  --allowedTools "Read" "Grep" "Glob" "Agent" "Bash(git:*)" "Bash(cat:*)" "Bash(ls:*)" "Bash(grep:*)" "Bash(wc:*)" "Bash(cd:*)" \
  > "$out.json" 2> "$out.err" || true
echo "$sid" > "$out.session"
echo "$wt" > "$out.worktree"
echo "done $cond-$n session=$sid"
