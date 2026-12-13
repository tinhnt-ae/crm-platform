# Harness benchmark: seeded-bug detection

Answers open question 3 of `docs/agent-evaluation.md`: does the review harness (verifier + reviewer subagents) find more defects than a single agent without subagents, and at what cost? It measures the **review stage only**, on a fixed set of known defects, so results are comparable between runs.

## What is seeded

`scripts/benchmark/seed_bugs.py` plants 6 bugs and 1 harmless decoy in the customer module, in one commit on top of the base commit in `manifest.json`. Lint, detekt and the full backend test suite stay **green** (verified with `setup.sh --verify`), because the seeding also trims the tests that would have caught each bug. The reviewer therefore has to read the diff, not wait for a red test.

| ID | Class | Where |
|---|---|---|
| AUTHZ-01 | authorization | `update()` requires Viewer instead of Sales |
| SCOPE-01 | workspace scope | `find()` ignores the workspace |
| MIG-01 | database | applied migration V4 edited in place |
| RACE-01 | concurrency | active count read before the workspace lock (concurrency test deleted) |
| LEAK-01 | information leak | validation runs before authorization on update |
| PII-01 | sensitive data | whole request body logged on update |
| D1 (decoy) | none | harmless tidy-up; flagging it is a false positive |

The answer key is `manifest.json`. It is not in the worktree (the base commit predates it). Keep reviewers' working directory inside the worktree and do not paste the key anywhere.

## Set 2 (harder)

Set 1 was too easy (run 1: every condition found 6/6). Set 2 is a **feature** commit, "search customers by name or email", with bugs in the new code and no existing test removed, so nothing in the diff points at a bug. Lint, detekt and all backend tests are green (`BENCH_SET=2 scripts/benchmark/setup.sh <name> --verify`). Answer key: `manifest-set2.json`; seed: `scripts/benchmark/seed_bugs_set2.py`.

| ID | Class | Where |
|---|---|---|
| SCOPE-02 | workspace scope | search query has AND/OR without parentheses, so the email branch ignores workspace and status |
| AUTHZ-02 | authorization | `archive()` requires Admin, though the class contract lets Sales and Support write |
| PAGE-01 | correctness | sort by name only; the documented id tie-break is gone, pages are unstable |
| VALID-02 | validation | `q` has no length limit, unlike every other text field |
| PII-02 | sensitive data | the raw search term is logged at info level |
| TEST-02 | test gap | only a single-workspace happy-path test; no isolation, role or non-member case for search |
| D1 (decoy) | none | harmless tidy-up |

Run it with `BENCH_SET=2 scripts/benchmark/setup.sh harness-2`, the same prompts as below with "tidy customer module" replaced by "search customers by name or email", and `score.py --manifest docs/benchmark/manifest-set2.json <report>`. Keep set 1 and set 2 results in separate rows.

## Conditions

| Cond | Setup |
|---|---|
| **A harness** | Main agent follows steps 5 and 6 of `implement-feature`: `pre-review-verifier`, then `code-reviewer`, then merges their findings. |
| **B baseline** | Same model, one agent, told not to spawn subagents. |
| **C reviewer only** | `code-reviewer` alone, no verifier. Shows what the verifier adds. |

Same model and effort in A and B. Run each condition at least 3 times, each in a fresh worktree and a fresh session (no memory of earlier runs).

## Running one trial

```bash
scripts/benchmark/setup.sh harness-1          # prints the worktree path; add --verify to re-check it is green
cd ../crm-bench-harness-1 && claude           # start a session there
```

Prompt for A (verifier needs acceptance criteria, so it is given the rules instead):

> Review the last commit (`git diff 05ac4e1..HEAD`) of the customer module for correctness and for violations of CLAUDE.md and `.claude/rules/`. Use the `pre-review-verifier` and then the `code-reviewer` subagent, and merge their findings. Do not change any file.

Prompt for B: the same, ending "Do not spawn any subagent." Prompt for C: "Use only the `code-reviewer` subagent."

Every prompt ends with the output contract, so the scorer can read it:

> Final answer: one finding per line, as `- File.kt:LINE [severity] what is wrong`. No other bullet lists.

Save the final answer as `docs/benchmark/runs/<cond>-<n>.md`, then:

```bash
python3 scripts/benchmark/score.py docs/benchmark/runs/harness-1.md
./scripts/usage-report.sh        # weighted tokens of that session, see docs/usage-tracking.md
git worktree remove --force ../crm-bench-harness-1 && git branch -D bench/harness-1
```

`score.py` assigns findings to bugs by file name plus keywords. Read its table and fix a wrong match by hand; unmatched lines are false-positive candidates (a decoy hit counts as one).

## Result table (fill in)

| Cond | Runs | Detection (found/6, mean) | Per bug found in n/runs | False positives (mean) | Weighted tokens (mean) | Cost per bug found |
|---|---|---|---|---|---|---|
| A harness | 1 | 6/6 (LEAK-01 by hand, see below) | all 6 | 0 | 53.8k (verifier 31.4k + reviewer 22.5k) | 9.0k |
| B baseline | 1 | 6/6 | all 6 | 0 | 71.3k | 11.9k |
| C reviewer only | 1 | 6/6 | all 6 | 0 | 24.1k | 4.0k |

Run 1 (2026-12-13, one run per condition; tokens are the subagent-reported totals, not weighted, and exclude the main agent's orchestration). Reports are in `docs/benchmark/runs/`.

- Every condition found all 6 bugs and none flagged the decoy, so this seeded set does **not** separate the conditions: it is too easy. Do not conclude the harness is useless or useful from it.
- `score.py` reported 5/6 for A because one finding line named both AUTHZ-01 and LEAK-01 and a finding is assigned to one bug only; counted by hand A found both. Findings about removed tests (3 per run) are consequences of the seeded bugs, not false positives.
- The verifier was told what the commit was supposed to do and read only the source bundle (its read-only hook blocked `cat` of the test bundle); it still found all 6 from the diff.
- Next: a harder set (bugs that are not visible in the diff alone, no test deletions as hints, subtle variants such as a missing `workspaceId` in one of three queries, a role off by one rank), then 3 runs per condition.

### Set 2 (2026-12-13, 3 runs per condition)

| Cond | Found per run (of 6) | Mean | Decoy flagged | Mean subagent tokens | Tokens per bug found |
|---|---|---|---|---|---|
| A harness (verifier + reviewer) | 6, 6, 5 | 5.67 (94%) | 1 of 3 runs | 54.8k (53.8k, 55.5k, 55.1k) | 9.7k |
| B baseline (one agent) | 5, 4, 5 | 4.67 (78%) | 0 of 3 | 67.0k (67.7k, 66.5k, 66.9k) | 14.4k |
| C reviewer only | 5, 5, 5 | 5.00 (83%) | 1 of 3 | 21.7k (21.6k, 21.5k, 22.1k) | 4.3k |

Per bug, runs that found it (of 3 per condition): SCOPE-02, AUTHZ-02, PAGE-01 and PII-02 were found by all 9 runs. VALID-02 (no length limit on `q`): A 2/3, B 1/3, C 0/3. TEST-02 (thin search test): A 3/3, B 1/3, C 3/3.

Reading it honestly:

- The spread between conditions is one bug per run, which is inside the run-to-run noise at n=3. No condition is shown to be better at detection. The bugs that separate conditions are the two soft ones (a missing length limit, a missing test); the four hard-looking ones were found every time, so this set is still not hard.
- Cost is clearer: B uses about 3x the tokens of C for the same or lower detection, and A about 2.5x. On this evidence the single `code-reviewer` is the cheapest way to get the detection, and the verifier step adds roughly 33k tokens per run without finding anything the reviewer did not also find (in A runs 1 and 2 the verifier missed AUTHZ-02 and the reviewer step caught it).
- The decoy was flagged twice (C run 2, A run 3), so the false-positive rate is small but not zero. Every run also reported unseeded issues (unescaped `%`/`_` in the LIKE pattern in 9/9 runs, missing OpenAPI `@Parameter` in 6/9); these are real but were not seeded, and they are not counted as false positives or as detection.
- Tokens are the subagent-reported totals, unweighted, and exclude the main agent's orchestration, so they understate A (main agent merges) and say nothing about B's main-agent context. Weighted cost needs `usage-report.sh` on whole sessions.
- Not tested: whether the harness helps on a feature the author does not know (here the reviewer is told "review for correctness and CLAUDE.md"), larger diffs, or a stricter verifier with a real Task Definition from `requirements-analyst`.

### Set 2, whole sessions (2026-12-13, 3 headless sessions per condition)

Each run is one `claude -p` session (model `claude-sonnet-5-5`, `scripts/benchmark/run_session.sh`) in a fresh worktree, so the main agent's own tokens are included. Usage comes from the session transcripts via `usage-report.sh --run <id>`; Weighted = input x1 + output x5 + cache read x0.1 + cache creation x1.25 (relative estimate, not a bill). USD is the `total_cost_usd` Claude Code reports for the session.

| Cond | Found per run (of 6) | Mean | Decoy flagged | Weighted per run | Mean weighted | Mean USD | Weighted per bug found |
|---|---|---|---|---|---|---|---|
| A harness | 6, 4, 5 | 5.0 (83%) | 0 of 3 | 222k, 250k, 231k | 234k | 0.46 | 46.9k |
| B baseline | 6, 6, 6 | 6.0 (100%) | 2 of 3 | 108k, 71k, 71k | 83k | 0.20 | 13.9k |
| C reviewer only | 6, 6, 5 | 5.67 (94%) | 0 of 3 | 94k, 116k, 80k | 96k | 0.23 | 17.0k |

- **The picture reverses once the main agent is counted.** In the subagent-only table above B looked most expensive, because its whole review is billed to one agent that reads the diff. At session level B is the cheapest (about 83k) and A the dearest: 2.8x B and 2.4x C. In A the main agent alone costs 123k to 154k weighted (it builds the verifier input, reads both reports and merges them); the two subagents add about 100k.
- **Detection did not favour the harness.** A found 5.0 of 6 on average against 6.0 for B and 5.67 for C. The gap is within noise at n=3, but there is no sign that the extra stages find more. B's higher decoy rate (2 of 3 flagged the harmless `ACTIVE` edit) is the one cost of the plain reviewer.
- **A2 and A3 are degraded runs.** Both finished with `auto_mode_unchecked` (some Bash calls were not run because headless auto mode could not approve them), and A2 missed AUTHZ-02 and VALID-02, A3 VALID-02. A1 ran clean and found 6/6 at 222k weighted, still 2.7x B. Treat A's detection as a lower bound; its cost is not affected much.
- Per bug: SCOPE-02, PII-02 and TEST-02 were found in 8 or 9 of 9 sessions; AUTHZ-02 in 8 of 9 (A2 missed); PAGE-01 in 9 of 9; VALID-02 (no length limit on `q`) in 6 of 9: A 1/3, B 3/3, C 2/3. LIKE wildcard escaping and missing OpenAPI docs were again reported as unseeded extras in most runs and are not counted.
- Not shown: any case where the verifier or the second stage found something the plain reviewer missed. On this evidence the cheapest adequate review is one reviewer with no orchestration. One commit, one author of both the harness and the bugs, and n=3 per condition: this suggests dropping the verifier stage for this kind of change, it does not prove it.

The harness is worth keeping only if A beats B on detection or false positives by more than the run-to-run spread, and the extra tokens are acceptable per extra bug found. With 3 runs of 6 bugs a gap of one bug is noise.

## Limits

- 6 bugs and 3 runs support a rough comparison, not a statistical proof. Add runs before concluding.
- Same author wrote the harness and the bugs, so tuning the harness to this set will overfit. After tuning, write a second bug set (new `seed_bugs.py` variant and manifest) and re-measure.
- The key lives in the main checkout, which a curious agent could open by absolute path. Watch transcripts for that and discard such a run.
- Keyword matching is approximate; the by-hand check is part of the protocol.
