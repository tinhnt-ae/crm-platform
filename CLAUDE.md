# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

Backend is scaffolded in `backend/` (Kotlin, Spring Boot 4, Gradle, Flyway, springdoc, Testcontainers); module packages exist but contain no business code yet. `frontend/` is scaffolded (Next.js 16, TypeScript, Tailwind 4, shadcn/ui, Vitest). Current focus is M1 (Claude Code harness); only the M2 scaffolding the harness needs (project setup, lint and test tooling, conventions) runs in parallel, and feature work waits until the skills are exercised on a real task. The README's milestone checklists are the source of truth for what is done.

## Commands

Run two ways (details in `backend/README.md`):

- Everything in Docker: `docker compose --profile full up --build`
- DB in Docker, backend local: `docker compose up -d db`, then `cd backend && ./gradlew bootRun`

Backend, from `backend/`: `./gradlew build` (compile + tests + lint), `./gradlew test`, single test `./gradlew test --tests 'com.crmplatform.CrmApplicationTests'`, `./gradlew ktlintFormat`, `./gradlew ktlintCheck detekt`. Tests use Testcontainers, so Docker must be running. Frontend, from `frontend/` with pnpm (Node is only available via nvm in non-interactive shells, so run `source ~/.nvm/nvm.sh && nvm use` in `frontend/` first): `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test`, single test `pnpm vitest run <file>`, `pnpm generate:api` (backend must be running).

Frontend components follow atomic design (`src/components/{atoms,molecules,organisms,templates}`, rules in `src/components/README.md`); shadcn primitives go in `atoms/`. Call the backend only through the generated client in `src/lib/api/`.

## What this project is

Two goals: (1) a workspace-based CRM for small businesses (customers/contacts, leads and conversion, deals, activities, support tickets, orders, Stripe subscriptions), and (2) a reusable Claude Code harness (rules, skills, agents, hooks, permissions, MCP) validated on real CRM tasks. Claude Code is the only target agent for now; multi-agent portability (Codex, Cursor, Copilot) is explicitly deferred.

## Planned stack

Kotlin + Spring Boot backend (Spring Data JPA, Spring Security, OpenAPI/Swagger), Next.js + TypeScript frontend, PostgreSQL with Flyway migrations, JUnit 5 + Testcontainers, GitHub Actions, Stripe SDK in test mode.

## Style and hooks

- 2-space indentation everywhere, defined in `.editorconfig` (and `.prettierrc.json` for the frontend).
- `.claude/hooks/format-lint-file.sh` (PostToolUse on Edit/Write) auto-formats the edited file (ktlint for Kotlin; Prettier + ESLint `--fix` for TS/JS) and exits 2 with remaining lint errors. Re-read a file after editing it, since the hook may have rewritten it.
- `.claude/hooks/lint-all.sh` (Stop) runs check-only ktlint/detekt, `npm run lint`, Prettier and `tsc --noEmit`, and blocks until they pass.
- `.claude/hooks/collect-usage.sh` (Stop and SessionEnd, async) records agent token usage into a local, git-ignored SQLite database; `./scripts/usage-report.sh` reports it without any LLM call. See `docs/usage-tracking.md`.
- Both hooks silently no-op until the tooling exists. The backend needs the ktlint and detekt Gradle plugins, and the frontend needs ESLint, Prettier and a `lint` npm script.

## Architecture rules

- Modular monolith. Don't add microservices, Kubernetes, Redis, Kafka, RAG or vector DBs without a validated requirement.
- The backend owns authorization and business rules. Enforce roles (Owner, Admin, Sales, Support, Viewer) server-side, not by hiding UI.
- All data is workspace-scoped; workspace isolation needs explicit tests.
- Schema changes go through Flyway migrations only.
- Keep business logic separate from infrastructure. Keep Stripe-specific code behind a boundary, outside core domain logic.
- API contracts are documented via OpenAPI.

## Billing constraints (M3)

- Stripe test mode only. Never store card numbers or CVC.
- Verify webhook signatures and process events idempotently (guard against duplicates).
- Subscription state is synced from webhooks. Never grant access based on a frontend redirect.
- Plan limits are enforced in the backend: Free = 2 members / 100 customers; Pro = 10 members / 2,000 customers (demo quotas).

## Workflow expectations

Follow: analyze requirements → inspect repo and conventions → plan → get plan approval → implement in small bounded changes → run relevant tests → review code and security → verify every acceptance criterion → human approval.

- Don't silently expand scope or add abstractions without a clear use case.
- Don't claim verification you didn't run; report test results accurately.
- Don't commit or push without explicit authorization.
- Document important architectural decisions in `docs/decisions/`.
- Planned harness skills: `implement-feature`, `review-code`, `generate-tests`, `investigate-bug`. Skills should encode workflows, not duplicate project docs.
