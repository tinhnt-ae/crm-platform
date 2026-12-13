---
name: implement-feature
description: Implement a CRM feature in phases (backend, then frontend), run the full test suite on both stacks, review, and report from a template. Handles backend-only and frontend-only features. Use when asked to build or extend a feature.
---

# Implement Feature

Do not commit or push without explicit authorization. Do not expand scope. Never claim a check passed that you did not run.

## 0. Analyze, classify, plan

1. Write numbered acceptance criteria (AC1, AC2, ...).
2. Read the conventions: `CLAUDE.md`, `.claude/rules/*.md`, and `frontend/src/components/README.md` for UI work. Inspect the affected code.
3. Classify the scope from the acceptance criteria and the code, not the wording of the request:
   - **Both**: new or changed API plus UI. Run phase 1, stop at its gate, then phase 2.
   - **Backend-only**: endpoint, migration or business rule with no screen. Run phase 1 only; there is no handoff gate. If the OpenAPI contract changed, still regenerate the client and run the frontend checks to catch breakage in existing code. Fix only that breakage, list it in the report, and offer new UI as a follow-up.
   - **Frontend-only**: screen, component, styling or client logic. Skip phase 1. First confirm every endpoint and field it needs already exists in `frontend/src/lib/api/schema.d.ts` (and in the running backend if in doubt). If something is missing, stop and tell the user a backend change is needed and offer to switch to "both". Never mock or hand-write API calls to work around it.
   - **Neither** (docs, config, tooling): this skill does not apply; say so and handle it directly.
   - **Unclear**: ask the user before continuing.
4. Present a plan with a Backend section and a Frontend section (omit the one that is skipped), state the classification, and wait for approval before editing.

## 1. Backend phase (skip unless backend changes)

Work in this order: Flyway migration (a new file, never edit an applied one) -> domain -> infrastructure -> API and OpenAPI -> security and config -> tests.

- The backend owns authorization and business rules. Everything is workspace-scoped and needs explicit isolation tests. Keep Stripe code behind its boundary.
- Gate, from `backend/` with Docker running: `./gradlew ktlintFormat`, then `./gradlew ktlintCheck detekt test`. Fix until green.
- **Stop and wait for the user's approval.** Give a short summary: endpoints, migration, test counts. The API contract is frozen from here; changing it means returning to this phase.

## 2. Frontend phase (skip unless frontend changes)

- Regenerate the client: `docker compose up -d db`, `./gradlew bootRun` in `backend/`, then `pnpm generate:api` in `frontend/`. Stop only what you started.
- Node is only available through nvm: run `source ~/.nvm/nvm.sh && nvm use` in `frontend/`. If node is still not found, put the version from `.nvmrc` on `PATH` from `~/.nvm/versions/node/`.
- Build bottom-up: atoms -> molecules -> organisms -> templates. Pages in `src/app/` only compose. Call the backend only through `src/lib/api/`. Hiding UI is not authorization.
- Follow the `implement-ui` skill for every UI change (design tokens, motion, forms, states, visual check). This applies to frontend-only features too.
- Add Vitest tests for new behavior.

## 3. Full test run

Always run both stacks, even for a single-stack change: a backend change can break the generated client, and a frontend change must not hide a backend regression. Run fresh, not from cache.

- Backend, from `backend/`: `./gradlew ktlintCheck detekt cleanTest test`
- Frontend, from `frontend/`: `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test`, `pnpm build`

Record each command's actual result and test counts. Anything red, skipped or not run is reported as such.

## 4. Review

Run the `code-reviewer` agent on the diff (use the `review-code` checklist as the standard). Fix Critical and Major findings, then repeat step 3 in full. List unfixed Minor findings in the report.

## 5. Report

Read `report-template.md` in this skill folder, fill every section, and print it in chat. Do not write a report file. Verify each acceptance criterion with evidence (a test name or command output). Label unmet or unverified criteria; never omit them.
