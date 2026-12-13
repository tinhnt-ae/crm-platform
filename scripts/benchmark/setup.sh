#!/usr/bin/env bash
# Create a benchmark worktree: the base commit plus the seeded bugs in one commit, and the current
# harness (.claude/) copied in. The answer key (docs/benchmark/) is never copied.
# Usage: [BENCH_SET=2] scripts/benchmark/setup.sh <run-name>      e.g. harness-1, baseline-1
# Prints the worktree path. Add --verify to run ktlintCheck, detekt and the full backend tests (Docker needed).
set -euo pipefail
name="${1:?usage: setup.sh <run-name> [--verify]}"
verify="${2:-}"
repo="$(git -C "$(dirname "$0")" rev-parse --show-toplevel)"
set_no="${BENCH_SET:-1}"
if [ "$set_no" = 2 ]; then seed=seed_bugs_set2.py; manifest=manifest-set2.json; msg="feat(customer): search customers by name or email"
else seed=seed_bugs.py; manifest=manifest.json; msg="chore(customer): tidy customer module"; fi
base="$(python3 -c "import json;print(json.load(open('$repo/docs/benchmark/$manifest'))['base_commit'])")"
wt="$repo/../crm-bench-$name"
[ ! -e "$wt" ] || { echo "$wt already exists" >&2; exit 1; }

git -C "$repo" worktree add -q -b "bench/$name" "$wt" "$base"
python3 "$repo/scripts/benchmark/$seed" "$wt"
git -C "$wt" -c user.name=bench -c user.email=bench@example.invalid commit -q -m "$msg"

# Current harness, without local usage data. Untracked/modified here, so it stays out of the reviewed diff.
rsync -a --exclude 'usage/' "$repo/.claude/" "$wt/.claude/"
[ -d "$repo/frontend/node_modules" ] && ln -s "$repo/frontend/node_modules" "$wt/frontend/node_modules" || true

if [ "$verify" = "--verify" ]; then
  (cd "$wt/backend" && ./gradlew --quiet ktlintCheck detekt test) && echo "verify: green" >&2
fi
echo "$wt"
echo "Review diff: git -C $wt diff $base..HEAD" >&2
