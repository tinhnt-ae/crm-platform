# Feature report template

Fill every section. Write "None" or "Skipped: <reason>" rather than deleting a section.

## 1. Summary

- **Feature:** <one line>
- **Scope:** Both | Backend-only | Frontend-only, and why. Name any skipped phase.
- **Status:** Done | Done with caveats | Blocked
- <2-3 lines: what now works and what the caveats are>

## 2. Acceptance criteria

| AC    | Criterion | Verified by (test name or command output) | Result                     |
| ----- | --------- | ----------------------------------------- | -------------------------- |
| AC-01 | ...       | ...                                       | Met / Not met / Unverified |

Scenarios (from the approved Task Definition):

| TC    | Type | Covered by (test name) | Result                    |
| ----- | ---- | ---------------------- | ------------------------- |
| TC-01 | ...  | ...                    | Passed / Failed / Not run |

## 3. Changes

**Backend:** migrations, endpoints (method and path), key files. Or "Skipped: <reason>".

**Frontend:** pages, organisms, key files, and whether the API client was regenerated. Or "Skipped: <reason>".

## 4. Test run

| Command                                       | Result                | Counts          |
| --------------------------------------------- | --------------------- | --------------- |
| `./gradlew ktlintCheck detekt cleanTest test` | Pass / Fail / Not run | tests, failures |
| `pnpm lint`                                   | ...                   |                 |
| `pnpm typecheck`                              | ...                   |                 |
| `pnpm format:check`                           | ...                   |                 |
| `pnpm test`                                   | ...                   | tests, files    |
| `pnpm build`                                  | ...                   |                 |

**Not run:** list anything skipped, with the reason.

## 5. Stages and findings

| Stage                | Status                                                                      | Rounds | Requests | Subagent tokens (tracker): raw / weighted |
| -------------------- | --------------------------------------------------------------------------- | ------ | -------- | ----------------------------------------- |
| Requirement analysis | ready / clarified / Skipped: <reason>                                       |        |          |                                           |
| Pre-review           | passed / failed / blocked / Skipped: small change                           |        |          |                                           |
| Code review          | approved / changes_requested / Skipped: lightweight                         |        |          |                                           |

| ID    | Severity | Finding | File:line | Status       |
| ----- | -------- | ------- | --------- | ------------ |
| PV-01 | high     | ...     | ...       | Fixed / Open |
| CR-01 | medium   | ...     | ...       | Fixed / Open |

Write "not available" when the usage tracker has no row for the run; the Agent result figure is last-request only, so do not use it. State the lightweight path here if it was used.

## 6. Decisions, deviations and risks

Architectural decisions (link `docs/decisions/` entries), deviations from the approved plan, known risks.

## 7. Follow-ups and how to try it

- Open follow-ups.
- Commands to run it locally.
- Changes are uncommitted; nothing was committed or pushed.
