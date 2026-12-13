"""Tests for the usage tracker. All transcripts here are SYNTHETIC fixtures built in temp dirs.

Run from the repository root:  python3 -m unittest discover -s scripts/usage -v
"""

import ast
import contextlib
import csv
import io
import json
import os
import sqlite3
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

sys.path.insert(0, str(Path(__file__).resolve().parent))
import usage  # noqa: E402

ROOT = Path(__file__).resolve().parents[2]
SESSION = "11111111-aaaa-bbbb-cccc-000000000001"
SENTINEL = "SECRET-SENTINEL-do-not-store"


def assistant(request_id, ts, *, model="claude-test-1", usage_fields=None, sidechain=False,
              agent_id=None, session=SESSION, block=0):
    usage_fields = {"input_tokens": 10, "output_tokens": 20, "cache_read_input_tokens": 30,
                    "cache_creation_input_tokens": 40} if usage_fields is None else usage_fields
    message = {"id": f"msg_{request_id}", "model": model,
               "content": [{"type": "text", "text": f"reply {SENTINEL}"}]}
    if usage_fields is not False:
        message["usage"] = usage_fields
    return {"type": "assistant", "requestId": request_id, "timestamp": ts, "sessionId": session,
            "isSidechain": sidechain, "agentId": agent_id, "apiBlockIndex": block, "message": message}


def user_line():
    return {"type": "user", "message": {"role": "user", "content": f"prompt {SENTINEL}"},
            "toolInput": {"command": f"cat {SENTINEL}"}}


class UsageTestCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.dir = Path(self.tmp.name)
        self.db = self.dir / "data" / "usage.db"
        patcher = mock.patch.dict(os.environ, {"CLAUDE_USAGE_DB": str(self.db)})
        patcher.start()
        self.addCleanup(patcher.stop)
        self.transcript = self.dir / f"{SESSION}.jsonl"

    def write(self, path, lines, mode="w"):
        path.parent.mkdir(parents=True, exist_ok=True)
        with path.open(mode) as handle:
            for line in lines:
                handle.write((line if isinstance(line, str) else json.dumps(line)) + "\n")

    def collect(self):
        return usage.main(["collect", "--transcript", str(self.transcript)])

    def rows(self, sql="SELECT * FROM usage_events ORDER BY event_id"):
        conn = sqlite3.connect(self.db)
        conn.row_factory = sqlite3.Row
        try:
            return conn.execute(sql).fetchall()
        finally:
            conn.close()

    def run_cli(self, *argv):
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            code = usage.main(list(argv))
        return code, out.getvalue()


class CollectionTests(UsageTestCase):
    def test_duplicate_block_lines_collapse_to_one_event(self):
        self.write(self.transcript, [assistant("req1", "2026-12-13T01:00:00.000Z", block=i) for i in range(3)])
        self.assertEqual(self.collect(), 0)
        rows = self.rows()
        self.assertEqual(len(rows), 1)
        self.assertEqual((rows[0]["input_tokens"], rows[0]["output_tokens"]), (10, 20))
        self.assertEqual((rows[0]["cache_read_tokens"], rows[0]["cache_creation_tokens"]), (30, 40))
        self.assertEqual(rows[0]["agent_id"], "main")
        self.assertEqual(rows[0]["source"], "transcript:main")
        self.assertEqual(rows[0]["run_id"], SESSION)

    def test_missing_values_stay_null_and_are_never_zero(self):
        self.write(self.transcript, [
            assistant("a", "2026-12-13T01:00:00.000Z", usage_fields={"input_tokens": 5, "output_tokens": 6}),
            assistant("b", "2026-12-13T01:00:01.000Z", usage_fields=False),
            assistant("c", "2026-12-13T01:00:02.000Z", usage_fields={"input_tokens": "7", "output_tokens": -1}),
        ])
        self.collect()
        by_id = {r["event_id"].split(":")[-1]: r for r in self.rows()}
        self.assertIsNone(by_id["a"]["cache_read_tokens"])
        self.assertIsNone(by_id["a"]["cache_creation_tokens"])
        self.assertEqual(by_id["a"]["input_tokens"], 5)
        for column in usage.TOKEN_COLUMNS:
            self.assertIsNone(by_id["b"][column])
            self.assertIsNone(by_id["c"][column])
        for column in ("task_id", "parent_session_id", "duration_ms", "status"):
            self.assertIsNone(by_id["a"][column])

    def test_subagent_attribution_and_status(self):
        self.write(self.transcript, [
            assistant("m1", "2026-12-13T01:00:00.000Z"),
            assistant("sidechain-in-main", "2026-12-13T01:00:01.000Z", sidechain=True),
        ])
        subdir = self.dir / SESSION / "subagents"
        self.write(subdir / "agent-abc123.jsonl", [
            assistant("s1", "2026-12-13T01:00:10.000Z", sidechain=True, agent_id="abc123",
                      usage_fields={"input_tokens": 1, "output_tokens": 2, "cache_read_input_tokens": 3,
                                    "cache_creation_input_tokens": 4}),
            assistant("s2", "2026-12-13T01:00:12.500Z", sidechain=True, agent_id="abc123"),
        ])
        self.write(subdir / "agent-abc123.meta.json", [{
            "agentType": "requirements-analyst", "model": "haiku", "finished": True,
            "description": f"task text {SENTINEL}"}])
        self.collect()
        agents = {r["agent_id"] for r in self.rows()}
        self.assertEqual(agents, {"main", "requirements-analyst"})
        self.assertEqual(len(self.rows("SELECT * FROM usage_events WHERE agent_id='main'")), 1)
        sub = self.rows("SELECT * FROM usage_events WHERE agent_id='requirements-analyst'")
        self.assertEqual(len(sub), 2)
        self.assertEqual({r["source"] for r in sub}, {"transcript:subagent"})
        executions = {r["agent_id"]: r for r in self.rows("SELECT * FROM executions")}
        self.assertEqual(executions["requirements-analyst"]["status"], "finished")
        self.assertEqual(executions["requirements-analyst"]["duration_ms"], 2500)
        self.assertIsNone(executions["main"]["status"])

    def test_unfinished_subagent_is_not_called_failed(self):
        subdir = self.dir / SESSION / "subagents"
        self.write(self.transcript, [assistant("m1", "2026-12-13T01:00:00.000Z")])
        self.write(subdir / "agent-x.jsonl", [assistant("s1", "2026-12-13T01:00:10.000Z", sidechain=True)])
        self.write(subdir / "agent-x.meta.json", [{"agentType": "code-reviewer", "finished": False}])
        self.collect()
        statuses = {r["status"] for r in self.rows("SELECT status FROM executions")}
        self.assertIn("unfinished", statuses)
        self.assertNotIn("failed", statuses)

    def test_reprocessing_is_idempotent_and_incremental(self):
        self.write(self.transcript, [assistant("r1", "2026-12-13T01:00:00.000Z")])
        self.collect()
        self.collect()
        self.assertEqual(len(self.rows()), 1)
        self.write(self.transcript, [assistant("r2", "2026-12-13T01:00:05.000Z")], mode="a")
        self.collect()
        self.assertEqual(len(self.rows()), 2)
        state = self.rows("SELECT offset FROM ingest_state")
        self.assertEqual(state[0]["offset"], self.transcript.stat().st_size)

    def test_partial_last_line_waits_for_completion(self):
        full = json.dumps(assistant("r1", "2026-12-13T01:00:00.000Z"))
        self.transcript.write_text(full[:40])
        self.collect()
        self.assertEqual(len(self.rows()), 0)
        self.transcript.write_text(full + "\n")
        self.collect()
        self.assertEqual(len(self.rows()), 1)

    def test_larger_output_updates_and_smaller_does_not(self):
        def line(out):
            return assistant("r1", "2026-12-13T01:00:00.000Z", usage_fields={
                "input_tokens": 1, "output_tokens": out, "cache_read_input_tokens": 0,
                "cache_creation_input_tokens": 0})
        self.write(self.transcript, [line(5)])
        self.collect()
        self.write(self.transcript, [line(50)], mode="a")
        self.collect()
        self.assertEqual(self.rows()[0]["output_tokens"], 50)
        self.write(self.transcript, [line(7)], mode="a")
        self.collect()
        self.assertEqual(self.rows()[0]["output_tokens"], 50)

    def test_truncated_file_is_reread_without_double_counting(self):
        self.write(self.transcript, [assistant(f"r{i}", f"2026-12-13T01:00:0{i}.000Z") for i in range(3)])
        self.collect()
        self.write(self.transcript, [assistant("r0", "2026-12-13T01:00:00.000Z")])
        self.collect()
        self.assertEqual(len(self.rows()), 3)

    def test_malformed_and_synthetic_lines_are_counted_not_fatal(self):
        self.write(self.transcript, [
            "{not json", "[1,2,3]", '"string"', "",
            assistant("ok", "2026-12-13T01:00:00.000Z"),
            assistant("syn", "2026-12-13T01:00:01.000Z", model="<synthetic>"),
            {"type": "assistant", "message": {"model": "m", "usage": {"input_tokens": 1}}},
        ])
        self.assertEqual(self.collect(), 0)
        self.assertEqual(len(self.rows()), 1)
        state = self.rows("SELECT bad_lines, skipped_lines FROM ingest_state")[0]
        self.assertEqual(state["bad_lines"], 1)
        self.assertEqual(state["skipped_lines"], 2)

    def test_prompt_text_and_tool_input_are_never_stored(self):
        self.write(self.transcript, [user_line(), assistant("r1", "2026-12-13T01:00:00.000Z")])
        subdir = self.dir / SESSION / "subagents"
        self.write(subdir / "agent-p.jsonl", [assistant("s1", "2026-12-13T01:00:01.000Z", sidechain=True)])
        self.write(subdir / "agent-p.meta.json", [{"agentType": "code-reviewer", "finished": True,
                                                    "description": SENTINEL}])
        self.collect()
        conn = sqlite3.connect(self.db)
        dump = "\n".join(conn.iterdump())
        conn.close()
        self.assertNotIn(SENTINEL, dump)
        for sidecar in self.db.parent.iterdir():
            self.assertNotIn(SENTINEL.encode(), sidecar.read_bytes())


class RobustnessTests(UsageTestCase):
    def run_collect(self, stdin, env_extra=None):
        env = {**os.environ, **(env_extra or {})}
        return subprocess.run([sys.executable, str(ROOT / "scripts/usage/usage.py"), "collect"],
                              input=stdin, capture_output=True, env=env, timeout=30)

    def test_garbage_input_never_fails_or_prints(self):
        for payload in (b"", b"not json", b"\xff\xfe\x00", b"[]", b'{"transcript_path": 5}',
                        b'{"transcript_path": "/definitely/missing.jsonl"}'):
            with self.subTest(payload=payload):
                result = self.run_collect(payload)
                self.assertEqual(result.returncode, 0)
                self.assertEqual(result.stdout, b"")
                self.assertEqual(result.stderr, b"")

    def test_unwritable_database_logs_without_content_and_exits_zero(self):
        self.write(self.transcript, [assistant("r1", "2026-12-13T01:00:00.000Z")])
        blocker = self.dir / "blocker"
        blocker.write_text("a file, not a directory")
        payload = json.dumps({"transcript_path": str(self.transcript), "session_id": SESSION}).encode()
        result = self.run_collect(payload, {"CLAUDE_USAGE_DB": str(blocker / "usage.db")})
        self.assertEqual(result.returncode, 0)
        self.assertEqual(result.stderr, b"")

    def test_hook_payload_collects_and_error_log_has_no_content(self):
        self.write(self.transcript, [assistant("r1", "2026-12-13T01:00:00.000Z")])
        payload = json.dumps({"transcript_path": str(self.transcript), "session_id": SESSION}).encode()
        self.assertEqual(self.run_collect(payload).returncode, 0)
        self.assertEqual(len(self.rows()), 1)
        (self.dir / "bad.jsonl").write_bytes(b"\x00\x01\x02")
        bad = json.dumps({"transcript_path": str(self.dir / "bad.jsonl")}).encode()
        self.assertEqual(self.run_collect(bad).returncode, 0)

    def test_internal_errors_are_logged_by_class_and_basename_only(self):
        self.write(self.transcript, [user_line(), assistant("r1", "2026-12-13T01:00:00.000Z")])
        self.db.parent.mkdir(parents=True, exist_ok=True)
        self.db.write_bytes(b"this is not a sqlite database " * 20)
        payload = json.dumps({"transcript_path": str(self.transcript)}).encode()
        result = self.run_collect(payload)
        self.assertEqual((result.returncode, result.stdout, result.stderr), (0, b"", b""))
        log = (self.db.parent / "collector.log").read_text()
        self.assertIn("DatabaseError", log)
        self.assertIn(self.transcript.name, log)
        self.assertNotIn(SENTINEL, log)
        self.assertNotIn(str(self.dir), log)

    def test_hook_script_exits_zero_silently(self):
        script = ROOT / ".claude/hooks/collect-usage.sh"
        env = {**os.environ, "CLAUDE_PROJECT_DIR": str(ROOT)}
        for payload in (b"garbage", json.dumps({"transcript_path": str(self.transcript)}).encode()):
            result = subprocess.run(["bash", str(script)], input=payload, capture_output=True, env=env, timeout=30)
            self.assertEqual(result.returncode, 0)
            self.assertEqual(result.stdout + result.stderr, b"")

    def test_module_uses_only_the_standard_library(self):
        allowed = {"argparse", "csv", "io", "json", "os", "sqlite3", "sys", "datetime", "pathlib"}
        tree = ast.parse((ROOT / "scripts/usage/usage.py").read_text())
        imported = set()
        for node in ast.walk(tree):
            if isinstance(node, ast.Import):
                imported |= {alias.name.split(".")[0] for alias in node.names}
            elif isinstance(node, ast.ImportFrom):
                imported.add((node.module or "").split(".")[0])
        self.assertLessEqual(imported, allowed)


class ReportTests(UsageTestCase):
    def seed(self):
        other = "22222222-aaaa-bbbb-cccc-000000000002"
        self.write(self.transcript, [
            assistant("m1", "2026-12-10T10:00:00.000Z"),
            assistant("m2", "2026-12-11T10:00:00.000Z", usage_fields={
                "input_tokens": 1, "output_tokens": 2, "cache_read_input_tokens": 3,
                "cache_creation_input_tokens": 4}),
        ])
        subdir = self.dir / SESSION / "subagents"
        self.write(subdir / "agent-a.jsonl", [assistant("s1", "2026-12-11T11:00:00.000Z", sidechain=True,
                                                         model="claude-other")])
        self.write(subdir / "agent-a.meta.json", [{"agentType": "code-reviewer", "finished": True}])
        usage.main(["collect", "--transcript", str(self.transcript)])
        second = self.dir / f"{other}.jsonl"
        self.write(second, [assistant("z1", "2026-12-12T10:00:00.000Z", session=other,
                                      usage_fields={"input_tokens": 100})])
        usage.main(["collect", "--transcript", str(second)])
        return other

    def test_totals_and_grouping(self):
        self.seed()
        code, text = self.run_cli("report")
        self.assertEqual(code, 0)
        self.assertIn("Agent Usage Report", text)
        self.assertIn("Missing usage data: 1 of 4 events", text)
        _, csv_text = self.run_cli("report", "--format", "csv")
        rows = {r["agent"]: r for r in csv.DictReader(io.StringIO(csv_text))}
        self.assertEqual(rows["main"]["calls"], "3")
        self.assertEqual(rows["main"]["input_tokens"], "111")  # 10 + 1 + 100
        self.assertEqual(rows["main"]["output_tokens"], "22")  # 20 + 2 + NULL
        self.assertEqual(rows["TOTAL"]["input_tokens"], "121")
        self.assertEqual(rows["TOTAL"]["events_with_missing_tokens"], "1")
        self.assertEqual(rows["code-reviewer"]["cache_creation_tokens"], "40")

    def test_weighted_cost_and_instance_grouping(self):
        self.assertEqual(usage.weighted(10, 2, 100, 8), round(10 + 2 * 5 + 100 * 0.1 + 8 * 1.25))
        self.assertIsNone(usage.weighted(10, None, 100, 8))
        self.seed()
        _, text = self.run_cli("report")
        self.assertIn("Weighted", text)
        self.assertIn("relative cost estimate, not a bill", text)
        _, text = self.run_cli("report", "--group-by", "instance", "--format", "csv")
        self.assertIn("instance", text.splitlines()[0])

    def test_all_null_group_is_reported_as_missing_not_zero(self):
        self.write(self.transcript, [assistant("n1", "2026-12-10T10:00:00.000Z", usage_fields=False)])
        self.collect()
        _, text = self.run_cli("report")
        self.assertIn("n/a", text)
        _, csv_text = self.run_cli("report", "--format", "csv")
        row = next(csv.DictReader(io.StringIO(csv_text)))
        self.assertEqual(row["input_tokens"], "")

    def test_filters(self):
        other = self.seed()
        def total(*argv):
            _, text = self.run_cli("report", "--format", "csv", *argv)
            return next(r for r in csv.DictReader(io.StringIO(text)) if r["agent"] == "TOTAL")["calls"]
        self.assertEqual(total(), "4")
        self.assertEqual(total("--run", other), "1")
        self.assertEqual(total("--agent", "code-reviewer"), "1")
        self.assertEqual(total("--model", "claude-other"), "1")
        self.assertEqual(total("--from", "2026-12-11"), "3")
        self.assertEqual(total("--to", "2026-12-10"), "1")
        self.assertEqual(total("--from", "2026-12-11", "--to", "2026-12-11"), "2")
        _, text = self.run_cli("report", "--group-by", "run", "--format", "csv")
        self.assertEqual({r["run"] for r in csv.DictReader(io.StringIO(text))}, {SESSION, other, "TOTAL"})
        _, text = self.run_cli("report", "--group-by", "model", "--format", "csv")
        self.assertIn("claude-other", text)

    def test_invalid_date_and_missing_database(self):
        code, text = self.run_cli("report")
        self.assertEqual(code, 0)
        self.assertIn("No usage data yet", text)
        self.seed()
        with self.assertRaises(SystemExit):
            self.run_cli("report", "--from", "12/11/2026")

    def test_export_and_csv_injection_guard(self):
        self.seed()
        out = self.dir / "events.csv"
        self.run_cli("export", "--out", str(out))
        with out.open() as handle:
            rows = list(csv.DictReader(handle))
        self.assertEqual(len(rows), 4)
        self.assertEqual(set(rows[0]), set(usage.EXPORT_COLUMNS))
        self.assertEqual(usage.csv_safe("=cmd|' /C calc'!A0"), "'=cmd|' /C calc'!A0")
        self.assertEqual(usage.csv_safe("code-reviewer"), "code-reviewer")

    def test_backup_copies_and_refuses_to_overwrite(self):
        self.seed()
        target = self.dir / "backups" / "usage-backup.db"
        code, _ = self.run_cli("backup", str(target))
        self.assertEqual(code, 0)
        conn = sqlite3.connect(target)
        self.assertEqual(conn.execute("SELECT COUNT(*) FROM usage_events").fetchone()[0], 4)
        conn.close()
        with self.assertRaises(SystemExit):
            self.run_cli("backup", str(target))


if __name__ == "__main__":
    unittest.main()
