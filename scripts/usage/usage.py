#!/usr/bin/env python3
"""Passive agent usage tracking for the Claude Code harness.

Collects actual token usage from Claude Code session transcripts into a local SQLite
database and reports it. No LLM is involved and nothing leaves the machine.

Subcommands:
  collect  ingest a session transcript and its subagent transcripts (hook entry point;
           never fails: it logs without content and exits 0)
  report   aggregate usage from SQLite (text or CSV)
  export   dump raw events as CSV
  backup   copy the database to a file

Only whitelisted fields are read or stored (ids, model, timestamps, token counts, agent
type, finished flag). Prompts, tool inputs and results, and source code are never kept.
The transcript layout is an internal Claude Code format: see docs/usage-tracking.md.
"""

import argparse
import csv
import io
import json
import os
import sqlite3
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

SCHEMA_VERSION = 1
MAX_LOG_BYTES = 100_000
TOKEN_FIELDS = (
    ("input_tokens", "input_tokens"),
    ("output_tokens", "output_tokens"),
    ("cache_read_tokens", "cache_read_input_tokens"),
    ("cache_creation_tokens", "cache_creation_input_tokens"),
)
TOKEN_COLUMNS = tuple(column for column, _ in TOKEN_FIELDS)

SCHEMA = """
CREATE TABLE IF NOT EXISTS usage_events (
  event_id TEXT PRIMARY KEY,
  run_id TEXT,
  task_id TEXT,
  agent_id TEXT NOT NULL,
  agent_instance TEXT,
  session_id TEXT,
  parent_session_id TEXT,
  model TEXT,
  input_tokens INTEGER,
  output_tokens INTEGER,
  cache_read_tokens INTEGER,
  cache_creation_tokens INTEGER,
  duration_ms INTEGER,
  status TEXT,
  started_at TEXT,
  recorded_at TEXT NOT NULL,
  source TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_events_run ON usage_events(run_id);
CREATE INDEX IF NOT EXISTS idx_events_agent ON usage_events(agent_id);
CREATE INDEX IF NOT EXISTS idx_events_model ON usage_events(model);
CREATE INDEX IF NOT EXISTS idx_events_started ON usage_events(started_at);
CREATE TABLE IF NOT EXISTS executions (
  execution_id TEXT PRIMARY KEY,
  run_id TEXT,
  session_id TEXT,
  agent_id TEXT NOT NULL,
  agent_instance TEXT,
  model TEXT,
  first_event_at TEXT,
  last_event_at TEXT,
  duration_ms INTEGER,
  status TEXT,
  source TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ingest_state (
  path TEXT PRIMARY KEY,
  offset INTEGER NOT NULL,
  bad_lines INTEGER NOT NULL DEFAULT 0,
  skipped_lines INTEGER NOT NULL DEFAULT 0
);
"""


def project_root() -> Path:
    return Path(__file__).resolve().parents[2]


def db_path() -> Path:
    override = os.environ.get("CLAUDE_USAGE_DB")
    if override:
        return Path(override)
    return project_root() / ".claude" / "usage" / "usage.db"


def now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3] + "Z"


def connect_rw(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(path, timeout=5)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.executescript(SCHEMA)
    conn.execute(f"PRAGMA user_version={SCHEMA_VERSION}")
    return conn


def log_error(error: BaseException, where: str) -> None:
    """Log the error class and a file basename only, never any content."""
    try:
        log = db_path().parent / "collector.log"
        log.parent.mkdir(parents=True, exist_ok=True)
        if log.exists() and log.stat().st_size > MAX_LOG_BYTES:
            lines = log.read_text(errors="ignore").splitlines()[-200:]
            log.write_text("\n".join(lines) + "\n")
        with log.open("a") as handle:
            handle.write(f"{now_iso()}\t{type(error).__name__}\t{os.path.basename(where)}\n")
    except Exception:  # noqa: BLE001 - logging must never raise
        pass


# --------------------------------------------------------------------------- collect


def _count(value):
    """A token count, or None when absent or not a non-negative integer."""
    if isinstance(value, bool) or not isinstance(value, int) or value < 0:
        return None
    return value


def _text(value, limit=200):
    return value[:limit] if isinstance(value, str) and value else None


def _parse_ts(value):
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except (AttributeError, ValueError):
        return None


def read_meta(path: Path) -> dict:
    """Whitelisted subagent metadata: agent type, model, finished flag."""
    try:
        raw = json.loads(path.read_text())
    except (OSError, ValueError):
        return {}
    if not isinstance(raw, dict):
        return {}
    finished = raw.get("finished")
    return {
        "agent_type": _text(raw.get("agentType")),
        "model": _text(raw.get("model")),
        "status": "finished" if finished is True else "unfinished" if finished is False else None,
    }


def ingest_file(conn, path: Path, *, session_id, agent_id, instance, source, meta=None, main=False):
    """Ingest new complete lines of one transcript. Returns the number of events seen."""
    meta = meta or {}
    key = str(path)
    row = conn.execute(
        "SELECT offset, bad_lines, skipped_lines FROM ingest_state WHERE path=?", (key,)
    ).fetchone()
    offset, bad, skipped = row if row else (0, 0, 0)
    size = path.stat().st_size
    if size < offset:  # truncated or replaced: start over
        offset, bad, skipped = 0, 0, 0
    with path.open("rb") as handle:
        handle.seek(offset)
        chunk = handle.read()
    end = chunk.rfind(b"\n") + 1  # a partial last line waits for the next run
    seen = 0
    recorded_at = now_iso()
    first_ts = last_ts = model_seen = None
    for raw_line in chunk[:end].splitlines():
        if not raw_line.strip():
            continue
        try:
            line = json.loads(raw_line)
        except ValueError:
            bad += 1
            continue
        if not isinstance(line, dict) or line.get("type") != "assistant":
            continue
        message = line.get("message")
        message = message if isinstance(message, dict) else {}
        if main and line.get("isSidechain") is True:
            continue  # counted from the subagent transcript
        request_id = _text(line.get("requestId")) or _text(message.get("id"))
        model = _text(message.get("model"))
        if not request_id or model == "<synthetic>":
            skipped += 1
            continue
        usage = message.get("usage")
        usage = usage if isinstance(usage, dict) else {}
        counts = {column: _count(usage.get(field)) for column, field in TOKEN_FIELDS}
        timestamp = _text(line.get("timestamp"), 40)
        event_session = _text(line.get("sessionId")) or session_id
        values = {
            "event_id": f"{event_session}:{instance}:{request_id}",
            "run_id": event_session,
            "agent_id": agent_id,
            "agent_instance": instance,
            "session_id": event_session,
            "model": model or meta.get("model"),
            "started_at": timestamp,
            "recorded_at": recorded_at,
            "source": source,
            **counts,
        }
        conn.execute(
            """
            INSERT INTO usage_events (event_id, run_id, agent_id, agent_instance, session_id, model,
              input_tokens, output_tokens, cache_read_tokens, cache_creation_tokens,
              started_at, recorded_at, source)
            VALUES (:event_id, :run_id, :agent_id, :agent_instance, :session_id, :model,
              :input_tokens, :output_tokens, :cache_read_tokens, :cache_creation_tokens,
              :started_at, :recorded_at, :source)
            ON CONFLICT(event_id) DO UPDATE SET
              input_tokens=excluded.input_tokens, output_tokens=excluded.output_tokens,
              cache_read_tokens=excluded.cache_read_tokens,
              cache_creation_tokens=excluded.cache_creation_tokens,
              model=COALESCE(excluded.model, usage_events.model)
            WHERE usage_events.output_tokens IS NULL
               OR COALESCE(excluded.output_tokens, -1) >= usage_events.output_tokens
            """,
            values,
        )
        seen += 1
        model_seen = model_seen or values["model"]
        if timestamp:
            first_ts = min(first_ts or timestamp, timestamp)
            last_ts = max(last_ts or timestamp, timestamp)
    conn.execute(
        "INSERT INTO ingest_state(path, offset, bad_lines, skipped_lines) VALUES (?,?,?,?) "
        "ON CONFLICT(path) DO UPDATE SET offset=excluded.offset, bad_lines=excluded.bad_lines, "
        "skipped_lines=excluded.skipped_lines",
        (key, offset + end, bad, skipped),
    )
    if seen or meta:
        upsert_execution(conn, session_id, agent_id, instance, model_seen or meta.get("model"),
                         first_ts, last_ts, meta.get("status"), source)
    return seen


def upsert_execution(conn, session_id, agent_id, instance, model, first_ts, last_ts, status, source):
    execution_id = f"{session_id}:{instance}"
    row = conn.execute(
        "SELECT first_event_at, last_event_at, model, status FROM executions WHERE execution_id=?",
        (execution_id,),
    ).fetchone()
    if row:
        first_ts = min(filter(None, (row[0], first_ts)), default=None)
        last_ts = max(filter(None, (row[1], last_ts)), default=None)
        model = model or row[2]
        status = status or row[3]
    start, end = _parse_ts(first_ts), _parse_ts(last_ts)
    duration = int((end - start).total_seconds() * 1000) if start and end else None
    conn.execute(
        """
        INSERT INTO executions (execution_id, run_id, session_id, agent_id, agent_instance, model,
          first_event_at, last_event_at, duration_ms, status, source)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(execution_id) DO UPDATE SET model=excluded.model,
          first_event_at=excluded.first_event_at, last_event_at=excluded.last_event_at,
          duration_ms=excluded.duration_ms, status=excluded.status
        """,
        (execution_id, session_id, session_id, agent_id, instance, model, first_ts, last_ts,
         duration, status, source),
    )


def collect_transcript(conn, transcript: Path, session_id=None) -> int:
    """Ingest a main transcript and its sibling subagent transcripts."""
    if transcript.suffix != ".jsonl" or not transcript.is_file():
        return 0
    session_id = session_id or transcript.stem
    total = ingest_file(conn, transcript, session_id=session_id, agent_id="main", instance="main",
                        source="transcript:main", main=True)
    subagent_dir = transcript.with_suffix("") / "subagents"
    if subagent_dir.is_dir():
        for sub in sorted(subagent_dir.glob("agent-*.jsonl")):
            instance = sub.stem[len("agent-"):]
            meta = read_meta(sub.with_suffix(".meta.json"))
            agent_id = meta.get("agent_type") or "unknown"
            try:
                total += ingest_file(conn, sub, session_id=session_id, agent_id=agent_id,
                                     instance=instance, source="transcript:subagent", meta=meta)
            except Exception as error:  # noqa: BLE001 - one bad file must not stop the rest
                log_error(error, str(sub))
    conn.commit()
    return total


def cmd_collect(args) -> int:
    """Always returns 0: telemetry must never interrupt a session."""
    target = args.transcript
    session_id = None
    try:
        if not target:
            payload = json.loads(sys.stdin.read() or "{}")
            if isinstance(payload, dict):
                target = _text(payload.get("transcript_path"), 4096)
                session_id = _text(payload.get("session_id"))
        if not target:
            return 0
        conn = connect_rw(db_path())
        try:
            collect_transcript(conn, Path(target), session_id)
        finally:
            conn.close()
    except Exception as error:  # noqa: BLE001
        log_error(error, target or "stdin")
    return 0


# --------------------------------------------------------------------------- report


def connect_ro(path: Path):
    if not path.is_file():
        return None
    conn = sqlite3.connect(f"file:{path}?mode=ro", uri=True, timeout=5)
    version = conn.execute("PRAGMA user_version").fetchone()[0]
    if version != SCHEMA_VERSION:
        conn.close()
        raise SystemExit(f"Unsupported usage database version {version} (expected {SCHEMA_VERSION})")
    return conn


def parse_date(value: str, name: str) -> date:
    try:
        return date.fromisoformat(value)
    except ValueError:
        raise SystemExit(f"{name} must be a date like 2026-12-31") from None


def filters(args, time_column: str):
    clauses, params = [], []
    for column, value in (("run_id", args.run), ("agent_id", args.agent), ("model", args.model)):
        if value:
            clauses.append(f"{column} = ?")
            params.append(value)
    if args.date_from:
        clauses.append(f"{time_column} >= ?")
        params.append(parse_date(args.date_from, "--from").isoformat())
    if args.date_to:
        clauses.append(f"{time_column} < ?")
        params.append((parse_date(args.date_to, "--to") + timedelta(days=1)).isoformat())
    where = (" WHERE " + " AND ".join(clauses)) if clauses else ""
    return where, params


GROUP_COLUMNS = {"agent": "agent_id", "model": "model", "run": "run_id",
                 "instance": "agent_instance"}

# Relative price weights per token kind (input = 1). An estimate of relative cost for comparing
# runs, not a bill: cache reads are cheap, cache creation and output cost more than plain input.
WEIGHTS = {"input": 1.0, "output": 5.0, "cache_read": 0.1, "cache_creation": 1.25}


def weighted(inp, outp, cread, ccreate):
    values = (inp, outp, cread, ccreate)
    if any(v is None for v in values):
        return None
    return round(inp * WEIGHTS["input"] + outp * WEIGHTS["output"]
                 + cread * WEIGHTS["cache_read"] + ccreate * WEIGHTS["cache_creation"])


def aggregate(conn, args):
    where, params = filters(args, "started_at")
    select = (
        "COUNT(*), SUM(input_tokens), SUM(output_tokens), SUM(cache_read_tokens), "
        "SUM(cache_creation_tokens), "
        "SUM(input_tokens IS NULL OR output_tokens IS NULL OR cache_read_tokens IS NULL "
        "OR cache_creation_tokens IS NULL)"
    )
    column = GROUP_COLUMNS[args.group_by]
    groups = conn.execute(
        f"SELECT COALESCE({column}, '(unknown)'), {select} FROM usage_events{where} "
        f"GROUP BY {column} ORDER BY {column}", params).fetchall()
    total = conn.execute(f"SELECT {select} FROM usage_events{where}", params).fetchone()
    ex_where, ex_params = filters(args, "first_event_at")
    executions = conn.execute(
        f"SELECT COALESCE(status, 'unknown'), COUNT(*) FROM executions{ex_where} "
        f"GROUP BY 1 ORDER BY 1", ex_params).fetchall()
    quality = conn.execute("SELECT SUM(bad_lines), SUM(skipped_lines) FROM ingest_state").fetchone()
    return groups, total, executions, quality


def fmt(value) -> str:
    return "n/a" if value is None else str(value)


def csv_safe(value):
    if isinstance(value, str) and value[:1] in ("=", "+", "-", "@"):
        return "'" + value
    return value


def render_text(args, groups, total, executions, quality) -> str:
    label = args.group_by.capitalize()
    width = max([len(label), 5] + [len(str(g[0])) for g in groups]) + 2
    line = width + 71
    out = ["Agent Usage Report", "=" * line]
    for name, value in (("Run", args.run), ("Agent", args.agent), ("Model", args.model),
                        ("From", args.date_from), ("To", args.date_to)):
        if value:
            out.append(f"{name}: {value}")
    out.append(f"{label:<{width}}{'Calls':>8}{'Input':>12}{'Output':>12}"
               f"{'CacheRead':>13}{'CacheCreate':>13}{'Weighted':>13}")
    out.append("-" * line)
    for name, calls, inp, outp, cread, ccreate, _missing in groups:
        out.append(f"{str(name):<{width}}{calls:>8}{fmt(inp):>12}{fmt(outp):>12}"
                   f"{fmt(cread):>13}{fmt(ccreate):>13}"
                   f"{fmt(weighted(inp, outp, cread, ccreate)):>13}")
    out.append("-" * line)
    calls, inp, outp, cread, ccreate, missing = total
    out.append(f"{'Total':<{width}}{calls:>8}{fmt(inp):>12}{fmt(outp):>12}"
               f"{fmt(cread):>13}{fmt(ccreate):>13}"
               f"{fmt(weighted(inp, outp, cread, ccreate)):>13}")
    out.append("")
    out.append("Weighted = input x1 + output x5 + cache read x0.1 + cache creation x1.25 "
               "(relative cost estimate, not a bill)")
    out.append(f"Cache Read:     {fmt(cread)}")
    out.append(f"Cache Creation: {fmt(ccreate)}")
    out.append("")
    out.append("Executions: " + (", ".join(f"{n} {s}" for s, n in executions) or "none")
               + "  (failed runs are not exposed by Claude Code and are never inferred)")
    out.append(f"Missing usage data: {missing or 0} of {calls} events have a null token field")
    out.append(f"Transcript lines skipped: {quality[0] or 0} unparseable, "
               f"{quality[1] or 0} without a request id")
    out.append("=" * line)
    return "\n".join(out)


def render_csv(args, groups, total) -> str:
    buffer = io.StringIO()
    writer = csv.writer(buffer, lineterminator="\n")
    writer.writerow([args.group_by, "calls", "input_tokens", "output_tokens", "cache_read_tokens",
                     "cache_creation_tokens", "events_with_missing_tokens"])
    for name, *rest in groups:
        writer.writerow([csv_safe(name)] + ["" if v is None else v for v in rest])
    writer.writerow(["TOTAL"] + ["" if v is None else v for v in total])
    return buffer.getvalue()


def cmd_report(args) -> int:
    conn = connect_ro(db_path())
    if conn is None:
        print("No usage data yet: the database does not exist. Run a session with the collector "
              "hook or `usage.py collect --transcript <file>`.")
        return 0
    try:
        groups, total, executions, quality = aggregate(conn, args)
    finally:
        conn.close()
    if args.format == "csv":
        sys.stdout.write(render_csv(args, groups, total))
    else:
        print(render_text(args, groups, total, executions, quality))
    return 0


EXPORT_COLUMNS = ("event_id", "run_id", "task_id", "agent_id", "agent_instance", "session_id",
                  "parent_session_id", "model", *TOKEN_COLUMNS, "duration_ms", "status",
                  "started_at", "recorded_at", "source")


def cmd_export(args) -> int:
    conn = connect_ro(db_path())
    if conn is None:
        print("No usage data yet.", file=sys.stderr)
        return 0
    where, params = filters(args, "started_at")
    rows = conn.execute(f"SELECT {', '.join(EXPORT_COLUMNS)} FROM usage_events{where} "
                        f"ORDER BY started_at, event_id", params).fetchall()
    conn.close()
    handle = open(args.out, "w", newline="") if args.out else sys.stdout
    try:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(EXPORT_COLUMNS)
        for row in rows:
            writer.writerow(["" if v is None else csv_safe(v) for v in row])
    finally:
        if args.out:
            handle.close()
    return 0


def cmd_backup(args) -> int:
    target = Path(args.file)
    if target.exists():
        raise SystemExit(f"Refusing to overwrite {target}")
    conn = connect_ro(db_path())
    if conn is None:
        raise SystemExit("No usage database to back up.")
    try:
        target.parent.mkdir(parents=True, exist_ok=True)
        conn.execute("VACUUM INTO ?", (str(target),))
    finally:
        conn.close()
    print(f"Backed up to {target}")
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="usage", description=__doc__.split("\n")[0])
    sub = parser.add_subparsers(dest="command", required=True)

    def add_filters(p):
        p.add_argument("--run", help="run id (the Claude Code session id)")
        p.add_argument("--agent", help="agent id, for example main or code-reviewer")
        p.add_argument("--model", help="model identifier")
        p.add_argument("--from", dest="date_from", help="first day, YYYY-MM-DD (UTC)")
        p.add_argument("--to", dest="date_to", help="last day, YYYY-MM-DD (UTC, inclusive)")

    collect = sub.add_parser("collect", help="ingest a transcript (reads a hook payload on stdin)")
    collect.add_argument("--transcript", help="path of a session .jsonl instead of a hook payload")
    collect.set_defaults(func=cmd_collect)

    report = sub.add_parser("report", help="aggregate usage")
    add_filters(report)
    report.add_argument("--group-by", choices=sorted(GROUP_COLUMNS), default="agent")
    report.add_argument("--format", choices=("text", "csv"), default="text")
    report.set_defaults(func=cmd_report)

    export = sub.add_parser("export", help="raw events as CSV")
    add_filters(export)
    export.add_argument("--out", help="write to this file instead of stdout")
    export.set_defaults(func=cmd_export)

    backup = sub.add_parser("backup", help="copy the database to a new file")
    backup.add_argument("file")
    backup.set_defaults(func=cmd_backup)
    return parser


def main(argv=None) -> int:
    args = build_parser().parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
