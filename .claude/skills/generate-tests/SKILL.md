---
name: generate-tests
description: Find the tests a change or module is missing and write them (backend unit, integration and workspace-isolation tests; frontend Vitest tests), then run them and report real results. Use when asked to add, extend or review test coverage.
---

# Generate Tests

Write tests that would fail if the code were wrong. Follow the existing tests; do not invent new helpers or frameworks when one exists. Change production code only to fix a defect a new test exposes, and say so. Do not commit or push without explicit authorization.

## 1. Decide the target

- A change: `git diff --stat origin/main...HEAD` plus `git status --short` for uncommitted files. A module or path the user names: that code.
- List the behavior at risk: business rules (validation limits, status transitions, computed totals), role rules (Owner, Admin, Sales, Support, Viewer), workspace isolation, concurrency (unique numbers, one-per-X rules, last-Owner), and UI states.
- Read the existing tests for that module before writing anything, and list what they already cover (`grep -n 'fun `' <TestClass>.kt`, `grep -n 'it(' <file>`). Only fill gaps; do not duplicate a scenario that is already asserted.

## 2. Pick the test level

| Behavior                                                               | Level                                                                                 | Where                                                                                                                                          |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Pure rule with no I/O (validation, `requireCanMoveTo`, totals, policy) | Backend unit test: plain JUnit 5, no Spring                                           | `backend/src/test/kotlin/com/crmplatform/<module>/<Module>RulesTests.kt` (model: `order/OrderRulesTests.kt`, `workspace/MemberPolicyTests.kt`) |
| Endpoint behavior, roles, error codes, persistence                     | Integration test: `@IntegrationTest @AutoConfigureMockMvc`, Testcontainers PostgreSQL | `<module>/<Module>ApiTests.kt`                                                                                                                 |
| Data of one workspace reachable from another                           | Isolation test                                                                        | `<module>/<Module>IsolationTests.kt`                                                                                                           |
| Races (numbering, uniqueness, locks)                                   | Concurrency test                                                                      | `<module>/<Module>ConcurrencyTests.kt`                                                                                                         |
| API wrapper (paths, params, error mapping)                             | Vitest, mock `@/lib/api/client`                                                       | `frontend/src/test/<module>-api.test.ts`                                                                                                       |
| Screen (states, role-based controls, forms)                            | Vitest + Testing Library, mock the `@/lib/api/<module>` module                        | `frontend/src/test/workspace-<module>.test.tsx`                                                                                                |

Prefer the cheapest level that proves the behavior. A rule tested only through the database is worth a unit test too.

## 3. Use the existing helpers

- Backend: call the API through the module's `<Module>Client` (`order/OrderClient.kt`, `deal/DealClient.kt`, ...), never raw MockMvc in the test body. Users and workspaces come from `workspace/WorkspaceClient`: `newUser()`, `createId(token, name)`, `join(owner, workspaceId, user, role)`. Add a method to the client when an endpoint has none.
- Name tests with backticks and cite the scenario ID when there is one: ``fun `TC-14 ...`()``. Keep names short: detekt fails lines over its maximum length, and a long test name is the usual cause.
- Frontend: mock with `vi.hoisted` + `vi.mock` (see `orders-api.test.ts`, `workspace-orders.test.tsx`). Never mock `fetch`.

## 4. What every workspace-data change must cover

- **Roles**: every reader role can read; only the writer roles can write (403 for the others); a non-member gets 404, not 403; no token gets 401.
- **Isolation**: with two users each owning a workspace, an id from workspace A returns 404 on every endpoint through workspace B (get, update, status or stage changes, archive); lists, counts and summaries of B never include A's rows; references to A's customers, deals and other records are refused; per-workspace sequences start independently. For a user who is a member of both, roles do not carry over and ids still do not cross.
- **Boundaries**: each limit at the maximum (accepted) and one past it (rejected), with the message key or error code asserted, not only the status.

## 5. Run and check

- Backend, from `backend/` (Docker running): `./gradlew test --tests 'com.crmplatform.<module>.*'`, then `./gradlew ktlintCheck detekt`. Read the counts from `build/test-results/test/TEST-*.xml`: a green build does not show how many tests ran.
- Frontend, from `frontend/` after `source ~/.nvm/nvm.sh && nvm use`: `pnpm vitest run <file>`, then `pnpm lint` and `pnpm typecheck`.
- For each important new assertion, make sure it can fail: break the rule briefly (or reason through which assertion would catch the break) and say which you checked this way.

## 6. Report

Per test class: what it covers, new test count, pass/fail. List the gaps you found and left, the checks you ran, and the checks you did not run (for example the full suite).
