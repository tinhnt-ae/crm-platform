---
name: implement-feature
description: Implement a CRM feature in stages (requirement analysis, backend, frontend), run the full test suite on both stacks, verify against acceptance criteria, review, and report from a template. Handles backend-only and frontend-only features. Use when asked to build or extend a feature.
---

# Implement Feature

You orchestrate and implement. Three read-only subagents help: `requirements-analyst` (before coding), `pre-review-verifier` (after the tests, large changes only) and `code-reviewer` (last, every non-lightweight change). Their input and output contracts live in their agent files; do not copy them here. Subagents never edit files, commit, push or spawn agents.

Do not commit or push without explicit authorization. Do not expand scope. Never claim a check passed that you did not run.

## Self-check (do first)

The Skill tool has returned a stale copy of this file before. Run `grep -c '^## [0-9]' .claude/skills/implement-feature/SKILL.md` (the file on disk) and compare it with the numbered steps in the text you were given (currently 8, steps 0-7). Open your first reply with `implement-feature: N steps loaded, N on disk`. If they differ, re-read the file with Read and follow the disk copy.

## Context policy

Keep in your context: the request, the approved Task Definition, key decisions, the changed-file list, concise test results, stage statuses, unresolved finding IDs and the next action. Never paste subagent transcripts, repo trees, full source files or full test logs. Subagent prompts contain only the fields their contract names; pass paths and signatures rather than file contents, and give the verifier and reviewer a diff command (`git diff <base> -- <files>`) instead of the diff text. Mention the task state only when it changes:

```yaml
task_state:
  stage: analysis | backend | frontend | tests | pre_review | code_review | report
  task_definition: pending | approved
  implementation: pending | done
  pre_review: pending | passed | failed | blocked | skipped
  code_review: pending | approved | changes_requested
  changed_files: []
  unresolved_findings: []
  next_action: ""
```

## 0. Classify

Classify the scope from the request and the code:

- **Both**: new or changed API plus UI. Run phase 1, stop at its gate, then phase 2.
- **Backend-only**: endpoint, migration or business rule with no screen. Run phase 1 only; there is no handoff gate. If the OpenAPI contract changed, still regenerate the client and run the frontend checks to catch breakage in existing code. Fix only that breakage, list it in the report, and offer new UI as a follow-up.
- **Frontend-only**: screen, component, styling or client logic. Skip phase 1. First confirm every endpoint and field it needs already exists in `frontend/src/lib/api/schema.d.ts` (and in the running backend if in doubt). If something is missing, stop and tell the user a backend change is needed and offer to switch to "both". Never mock or hand-write API calls to work around it.
- **Lightweight**: no behavior change (docs, comments, copy, formatting, config with no runtime effect). Skip all three subagents, make the change, run the relevant checks and say in the report that the lightweight path was used.
- **Neither** (tooling or harness changes): this skill does not apply; say so and handle it directly.
- **Unclear**: ask the user before continuing.

## 1. Requirement analysis (skip for lightweight)

1. Read `CLAUDE.md` and `.claude/rules/*.md` only as far as needed to write the task input: feature request, 3-5 project constraints, a short architecture summary, and the relevant interfaces (file paths and signatures). `frontend/src/components/README.md` and the `implement-ui` skill apply to UI work.
2. Spawn `requirements-analyst` with that input and nothing else.
3. If `status` is `clarification_required`, ask the user the blocking questions, then run the analyst once more with the answers added. Never start implementing while an essential requirement is ambiguous.
4. Check the Task Definition: every scenario maps to a criterion, scope is not inflated, assumptions are stated. Fix gaps yourself or send them back once.
5. Present the plan to the user with a short Task Definition summary (criteria, scenarios, scope, assumptions) and the Backend and Frontend sections (omit a skipped one), then **wait for approval** before editing. Keep only the approved definition from here on.

## 2. Backend phase (skip unless backend changes)

Work in this order: Flyway migration (a new file, never edit an applied one) -> domain -> infrastructure -> API and OpenAPI -> security and config -> tests.

- The backend owns authorization and business rules. Everything is workspace-scoped and needs explicit isolation tests. Keep Stripe code behind its boundary.
- Map tests to scenario IDs (a test name or comment citing `TC-xx`).
- Gate, from `backend/` with Docker running: `./gradlew ktlintFormat`, then `./gradlew ktlintCheck detekt test`. Fix until green.
- **Stop and wait for the user's approval.** Give a short summary: endpoints, migration, test counts. The API contract is frozen from here; changing it means returning to this phase.

## 3. Frontend phase (skip unless frontend changes)

- Regenerate the client: `docker compose up -d db`, `./gradlew bootRun` in `backend/`, then `pnpm generate:api` in `frontend/`. Stop only what you started.
- Node is only available through nvm: run `source ~/.nvm/nvm.sh && nvm use` in `frontend/`. If node is still not found, put the version from `.nvmrc` on `PATH` from `~/.nvm/versions/node/`.
- Build bottom-up: atoms -> molecules -> organisms -> templates. Pages in `src/app/` only compose. Call the backend only through `src/lib/api/`. Hiding UI is not authorization.
- Follow the `implement-ui` skill for every UI change (design tokens, motion, forms, states, visual check). This applies to frontend-only features too.
- Add Vitest tests for new behavior, mapped to scenario IDs.

## 4. Full test run

Always run both stacks, even for a single-stack change: a backend change can break the generated client, and a frontend change must not hide a backend regression. Run fresh, not from cache. Use the deterministic tools for everything they can check; do not spend subagent tokens on lint or compile results.

- Backend, from `backend/`: `./gradlew ktlintCheck detekt cleanTest test`
- Frontend, from `frontend/`: `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test`, `pnpm build`

Record each command's actual result and test counts. Anything red, skipped or not run is reported as such. Fix failures before the next stage.

## 5. Review bundles and pre-review verification (skip for lightweight)

Build two review bundles in the scratchpad first, because the agents' cost is driven by how many requests they make, not by file size. Each bundle is one text file made with a single `cat` of an explicit file list, each file under an `=== <path>` header: `review-src.txt` (changed production source, backend and frontend, new untracked files included) and `review-tests.txt` (changed test files). Leave out generated files (`schema.d.ts`), lockfiles and docs. The agents read each bundle with one `cat`.

Then choose the route. A change is **large** when it touches both stacks or the approved Task Definition has more than 8 acceptance criteria; otherwise it is **small**. Run the verifier only for a large change: its job is mapping many criteria and scenarios to the tests that assert them. For a small change set `pre_review: skipped`, go straight to step 6, and say "Skipped: small change (one stack, 8 criteria or fewer)" in the report. Why: in the seeded-bug benchmark (`docs/benchmark/README.md`) a single reviewer found as many defects as the verifier plus reviewer at 2.4x lower whole-session cost, and the verifier found nothing the reviewer missed. That benchmark did not exercise criterion-to-test mapping, which is why the verifier stays for large changes.

Large route: spawn `pre-review-verifier` with the approved Task Definition, the changed-file list, both bundle paths, the diff command and base ref, concise test results (counts and failures only), and the names of the relevant rule files.

- `passed`: continue to code review.
- `failed`: check each finding against the code. Fix verified findings within the approved scope, rerun the affected tests, then re-run the verifier once with only the unresolved finding IDs, and rebuild the bundles so they hold only the files changed since the last round. One re-check round: if findings remain, stop and report them to the user.
- `blocked`: resolve the missing prerequisite (usually a test that could not run), then re-run once.
- `clarification_required`: ask the user.

Do not start code review while a blocking pre-review finding is unresolved.

## 6. Code review (skip for lightweight)

Run it for every change that is not lightweight; an independent reviewer is the one stage the benchmark found worth its cost on small and large changes alike. Spawn `code-reviewer` in workflow mode with: the approved scope (objective and criteria), the changed-file list, `review-src.txt` as `source_bundle`, the diff command, the test results and any mutation-check results.

- Large route (verifier ran): add the pre-review summary (status, finding IDs and `files_read`). Do not pass test files; the verifier owns them.
- Small route (verifier skipped): omit `pre_review_report` and pass `review-tests.txt` as `test_bundle`, so the reviewer reads the tests itself and checks coverage of every criterion, role rule and workspace-isolation rule the diff touches.

- `approved`: continue to the report.
- `changes_requested`: evaluate each finding, fix verified defects within scope, rerun the affected tests, then re-run the reviewer once with only the unresolved finding IDs and a bundle of the files changed since. If one finding is "incomplete review", the bundle is its `coverage.not_read` files; do not treat that as a defect. One re-check round: if findings remain, stop and report them to the user. List unfixed low-severity findings in the report.

If code changed after the last full run, repeat step 4 once before reporting.

## 7. Report

Read `report-template.md` in this skill folder, fill every section, and print it in chat. Do not write a report file. Verify each acceptance criterion and scenario with evidence (a test name or command output). Label unmet or unverified items; never omit them. Take each subagent's token usage from the local tracker (`./scripts/usage-report.sh --group-by agent --from <today>`, and the `executions` rows for per-run figures), not from the Agent result: the number shown there is the size of the agent's last request only and understates its work (3-4x in practice). Say so if the tracker was not available. Use `--group-by instance` for per-run figures and quote both the raw total and the `Weighted` column (a relative cost estimate: cache reads count 0.1, cache creation 1.25, output 5), because raw totals are mostly cheap cache reads. Report how many requests each subagent made.
