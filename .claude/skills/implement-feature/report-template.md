# Feature report template

Fill every section. Write "None" or "Skipped: <reason>" rather than deleting a section.

## 1. Summary

- **Feature:** <one line>
- **Scope:** Both | Backend-only | Frontend-only, and why. Name any skipped phase.
- **Status:** Done | Done with caveats | Blocked
- <2-3 lines: what now works and what the caveats are>

## 2. Acceptance criteria

| AC  | Criterion | Verified by (test name or command output) | Result                     |
| --- | --------- | ----------------------------------------- | -------------------------- |
| AC1 | ...       | ...                                       | Met / Not met / Unverified |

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

## 5. Review findings

| Severity | Finding | File:line | Status       |
| -------- | ------- | --------- | ------------ |
| Major    | ...     | ...       | Fixed / Open |

## 6. Decisions, deviations and risks

Architectural decisions (link `docs/decisions/` entries), deviations from the approved plan, known risks.

## 7. Follow-ups and how to try it

- Open follow-ups.
- Commands to run it locally.
- Changes are uncommitted; nothing was committed or pushed.
