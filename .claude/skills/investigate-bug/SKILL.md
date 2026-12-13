---
name: investigate-bug
description: Reproduce, analyze and diagnose a defect before fixing it, then fix it with a regression test. Use when given an error, failing test, unexpected behavior or a bug report.
---

# Investigate Bug

Diagnose first, fix second. Do not edit production code until the root cause is stated with evidence.

## 1. Understand the report

- Restate the expected behavior and the actual behavior in one line each. If the report is ambiguous, check `docs/decisions/` and the README before asking.
- Decide which stack is involved (`backend/`, `frontend/` or both) and which module or screen.

## 2. Reproduce

- Prefer a failing automated test: Vitest in `frontend/src/test/`, JUnit + Testcontainers in `backend/src/test/`.
- If a test is impractical (browser reload, layout), reproduce through the running app and record the exact steps.
- Do not continue until you can trigger the defect, or say plainly that you could not.

## 3. Isolate

- Trace the path end to end: UI component -> `src/lib/api/` wrapper -> backend controller -> domain -> repository.
- Check `docs/decisions/*.md` "Known limitations": the behavior may be a documented trade-off, not an accident. Say so if it is.
- Use `git log -p` / `git blame` on the suspect lines. Rule out data, config and environment before blaming code.

## 4. Diagnose

Write down:

- **Root cause**: the specific line or decision, not the symptom.
- **Evidence**: test output, log line, or code reference (`file:line`).
- **Blast radius**: other callers, tabs, roles or workspaces affected by the same cause.

## 5. Plan the smallest fix

- Fix the cause, not the symptom. No refactors or new abstractions beyond what the fix needs.
- Respect the architecture rules in `CLAUDE.md` (server-side authorization, workspace scoping, Flyway only).
- List security or compatibility trade-offs. If the fix is non-trivial or changes a documented decision, get approval before implementing.

## 6. Fix and verify

- Make the reproduction test pass, keep it as a regression test.
- Run the related suites (`pnpm test`, `pnpm typecheck`, `pnpm lint`; `./gradlew test` for backend changes). Report real results only.
- Update the decision record or docs if the fix changes a documented behavior.

## 7. Report

Root cause, fix, tests added, checks run (with results), and any follow-up left open. Do not commit without explicit authorization.
