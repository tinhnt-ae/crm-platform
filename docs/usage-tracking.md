# Agent usage tracking

Passive, local token accounting for Claude Code sessions, the main agent and its subagents. A hook records usage after every turn into SQLite; a script reports it. Reporting reads the database only: no LLM, no new agent, no network.

## How it works

```text
Claude Code session transcripts          (~/.claude/projects/<project>/<session>.jsonl
  main + subagents/agent-<id>.jsonl)      and <session>/subagents/)
        |  Stop / SessionEnd hook (async, never blocks, always exits 0)
        v
.claude/hooks/collect-usage.sh  ->  scripts/usage/usage.py collect
        v
.claude/usage/usage.db  (SQLite, git-ignored)
        v
scripts/usage-report.sh  ->  text or CSV
```

The hook payload carries no token counts, so the collector reads the transcript files that Claude Code writes. It ingests incrementally (a byte offset per file) and idempotently (one row per API request, keyed by session, agent instance and `requestId`). Requires `python3` (standard library only).

## Commands

```bash
./scripts/usage-report.sh                                  # totals grouped by agent
./scripts/usage-report.sh --group-by model                 # or run
./scripts/usage-report.sh --run <session-id>
./scripts/usage-report.sh --agent code-reviewer --model claude-sonnet-5-5
./scripts/usage-report.sh --from 2026-12-01 --to 2026-12-31
./scripts/usage-report.sh --format csv
./scripts/usage-report.sh export --out events.csv          # raw events (same filters)
./scripts/usage-report.sh backup ~/backups/usage.db        # consistent copy; refuses to overwrite
python3 scripts/usage/usage.py collect --transcript <file> # ingest by hand (backfill)
python3 -m unittest discover -s scripts/usage -v           # tests (synthetic fixtures)
```

`CLAUDE_USAGE_DB` overrides the database path. The database, `collector.log` and exports under `.claude/usage/` are git-ignored; keep exports and backups out of the repository too.

## Example

```text
Agent Usage Report
================================================================================
Agent                    Calls       Input      Output    CacheRead  CacheCreate
--------------------------------------------------------------------------------
claude-code-guide            9          18        9823       297384       113771
code-reviewer               44          90       40005      1006741       227749
general-purpose             14          30       12073       527571       164336
main                       213         478      296449     39481385       870153
pre-review-verifier          7          14         990        80710        14889
requirements-analyst         1           2         521            0         8205
web-fetch                    4           8        6943        93399        57994
--------------------------------------------------------------------------------
Total                      292         640      366804     41487190      1457097

Cache Read:     41487190
Cache Creation: 1457097

Executions: 14 finished, 1 unknown  (failed runs are not exposed by Claude Code and are never inferred)
Missing usage data: 0 of 292 events have a null token field
Transcript lines skipped: 0 unparseable, 0 without a request id
================================================================================
```

(Real data from one long session; the numbers are actual API usage.)

## Schema (`PRAGMA user_version = 1`)

- `usage_events`: one row per API request. `event_id` (PK), `run_id`, `task_id`, `agent_id`, `agent_instance`, `session_id`, `parent_session_id`, `model`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens`, `duration_ms`, `status`, `started_at`, `recorded_at`, `source` (`transcript:main` or `transcript:subagent`).
- `executions`: one row per main session or subagent run (agent, model, first and last event time, derived duration, status).
- `ingest_state`: byte offset and skipped-line counters per transcript file.

## What is and is not recorded

| Field                                                                           | Status                                                                                                                                                                 |
| ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input, output, cache-read and cache-creation tokens, model, timestamp           | Actual values from the API usage block. Missing or invalid values are stored as NULL and shown as `n/a`; they are never estimated or zero-filled.                      |
| `agent_id`                                                                      | `main`, or the subagent type (`code-reviewer`, `general-purpose`, ...), from the subagent's metadata.                                                                  |
| `run_id`                                                                        | The Claude Code session id. Claude Code does not expose a workflow run, so one session is one run; use `--agent`/`--from` to isolate a workflow inside a long session. |
| `task_id`, `parent_session_id`, per-request `duration_ms`, per-request `status` | Not exposed: always NULL. Subagents share the parent's session id.                                                                                                     |
| Execution duration                                                              | Derived from the first and last request timestamps (4% below the figure Claude Code reports for the one subagent where both were available); labelled derived.         |
| Execution status                                                                | `finished` or `unfinished` from subagent metadata. Failed runs are not exposed and are never inferred.                                                                 |

## Reading the numbers

- Totals add every API request. The "tokens" figure Claude Code prints for a finished subagent is the size of its **last** request only (verified: it matched the collector's last request for 13 of 13 subagents), so it understates the work. Example: a reviewer run reported as 45,205 tokens made 9 requests totalling 303,540.
- Cache-read tokens are re-read context and dominate the totals. They are listed separately; they are not a bill. The `Weighted` column combines the four counts with fixed relative weights (input 1, output 5, cache read 0.1, cache creation 1.25) so runs can be compared by likely cost rather than by raw volume. It is an estimate of relative cost, not a price: the weights are assumptions, not read from any bill. `--group-by instance` splits a session into its individual subagent runs.

## Privacy

Only these fields are read and stored: ids, model, timestamps, the four token counts, agent type, the subagent `finished` flag. Prompts, replies, tool inputs and results, source code, the subagent description field and environment variables are never read into the database. Errors are logged to `.claude/usage/collector.log` as a timestamp, exception class and file basename only. Nothing is transmitted anywhere.

## Limitations

- **The transcript layout is an internal, undocumented Claude Code format** and may change in any release (the documented alternative is OpenTelemetry, which needs a receiver and is out of scope). The collector tolerates missing or renamed fields by storing NULL and counting unparseable lines (shown in the report); a format change shows up as NULLs or zero events, not as wrong numbers. Re-check the report after upgrading Claude Code.
- Usage appears after the next `Stop`/`SessionEnd` event, and a subagent's file is complete only once it has finished. A session that ends abnormally may miss its final turn until `collect --transcript` is run by hand.
- The main agent's requests are recorded under `main` for the whole session, including work done before or after a workflow.
- Transcripts are only read from the machine that ran the session; there is no multi-machine merge.
