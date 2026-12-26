# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Layout

Backend in `backend/` (Kotlin, Spring Boot 4, Gradle, Flyway, springdoc, Testcontainers): one package per module under `com.crmplatform`, each with `api/`, `domain/` and `infrastructure/`. Frontend in `frontend/` (Next.js 16, TypeScript, Tailwind 4, shadcn/ui, Vitest), built from the mockups in `docs/design/` (rules in `docs/design/DESIGN.md`). Decisions per module are in `docs/decisions/`.

What is done and what is open lives only in the README's milestone checklists (section 8). Read them there; do not copy status into this file.

## Commands

Run two ways (details in `backend/README.md`):

- Everything in Docker: `docker compose --profile full up --build`
- DB in Docker, backend local: `docker compose up -d db`, then `cd backend && ./gradlew bootRun`

Backend, from `backend/`: `./gradlew build` (compile + tests + lint), `./gradlew test`, single test `./gradlew test --tests 'com.crmplatform.CrmApplicationTests'`, `./gradlew ktlintFormat`, `./gradlew ktlintCheck detekt`. Tests use Testcontainers, so Docker must be running. Frontend, from `frontend/` with pnpm (Node is only available via nvm in non-interactive shells, so run `source ~/.nvm/nvm.sh && nvm use` in `frontend/` first): `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test`, single test `pnpm vitest run <file>`, `pnpm generate:api` (backend must be running), `pnpm build`.

Frontend components follow atomic design (`src/components/{atoms,molecules,organisms,templates}`, rules in `src/components/README.md`); shadcn primitives go in `atoms/`. Call the backend only through the generated client in `src/lib/api/` (one wrapper file per module next to `schema.d.ts`).

## What this project is

Two goals: (1) a workspace-based CRM for small businesses (customers/contacts, leads and conversion, deals, activities, support tickets, orders, Stripe subscriptions), and (2) a reusable Claude Code harness (rules, skills, agents, hooks, permissions, MCP) validated on real CRM tasks. Claude Code is the only target agent for now; multi-agent portability (Codex, Cursor, Copilot) is explicitly deferred.

## Stack

Kotlin + Spring Boot backend (Spring Data JPA, Spring Security, OpenAPI/Swagger), Next.js + TypeScript frontend, PostgreSQL with Flyway migrations, JUnit 5 + Testcontainers, GitHub Actions (`.github/workflows/ci.yml`), Stripe SDK in test mode (planned, M3).

## Style and hooks

- 2-space indentation everywhere, defined in `.editorconfig` (and `.prettierrc.json` for the frontend).
- `.claude/hooks/guard-protected-files.sh` (PreToolUse on Edit/Write) blocks edits to a Flyway migration already on `main` and to the generated `frontend/src/lib/api/schema.d.ts`.
- `.claude/hooks/format-lint-file.sh` (PostToolUse on Edit/Write) auto-formats the edited file (ktlint for Kotlin; Prettier + ESLint `--fix` for TS/JS) and exits 2 with remaining lint errors. Re-read a file after editing it, since the hook may have rewritten it.
- `.claude/hooks/lint-all.sh` (Stop) runs check-only ktlint/detekt, `pnpm lint`, Prettier and `pnpm typecheck`, and blocks until they pass. CI (`.github/workflows/ci.yml`) runs the same checks plus both test suites on every pull request and push to `main`.
- `.claude/hooks/collect-usage.sh` (Stop and SessionEnd, async) records agent token usage into a local, git-ignored SQLite database; `./scripts/usage-report.sh` reports it without any LLM call. See `docs/usage-tracking.md`.
- `.claude/hooks/readonly-bash.sh` restricts the Bash tool of the read-only `code-reviewer` and `pre-review-verifier` agents.
- The hooks silently no-op when their tooling is absent. Permissions in `.claude/settings.json` allow the gradle and pnpm check commands and ask before `git commit`, `git push` and `gh pr`.

## Architecture rules

- Modular monolith. Don't add microservices, Kubernetes, Redis, Kafka, RAG or vector DBs without a validated requirement.
- The backend owns authorization and business rules. Enforce roles (Owner, Admin, Sales, Support, Viewer) server-side, not by hiding UI.
- All data is workspace-scoped; workspace isolation needs explicit tests.
- Schema changes go through Flyway migrations only.
- Keep business logic separate from infrastructure. Keep Stripe-specific code behind a boundary, outside core domain logic.
- API contracts are documented via OpenAPI.

- Plan limits are enforced in the backend: Free = 2 members / 100 customers; Pro = 10 members / 2,000 customers (demo quotas).
- Stripe and subscription rules (M3) are in `.claude/rules/billing.md`, loaded when billing code is touched.

## Workflow expectations

Follow: analyze requirements → inspect repo and conventions → plan → get plan approval → implement in small bounded changes → run relevant tests → review code and security → verify every acceptance criterion → human approval.

- Don't silently expand scope or add abstractions without a clear use case.
- Don't claim verification you didn't run; report test results accurately.
- Don't commit or push without explicit authorization.
- Document important architectural decisions in `docs/decisions/`.
- Harness skills in `.claude/skills/`: `implement-feature` (uses the `requirements-analyst`, `pre-review-verifier` and `code-reviewer` agents), `implement-ui` (with `ui-design`, `ui-motion` and `review-ui`), `review-code`, `generate-tests`, `investigate-bug`. Skills should encode workflows, not duplicate project docs. Rules scoped by path are in `.claude/rules/`.
