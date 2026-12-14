# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

Backend (`backend/`, Kotlin, Spring Boot 4, Gradle, Flyway, springdoc, Testcontainers) has authentication, workspaces, members and roles, customers, contacts, leads (with conversion), deals and activities. Each module is a package under `com.crmplatform` with `api/`, `domain/` and `infrastructure/`. Frontend (`frontend/`, Next.js 16, TypeScript, Tailwind 4, shadcn/ui, Vitest) has the auth screens, workspaces, members, customers, contacts, leads, the deals pipeline and activities, built from the mockups in `docs/design/` (rules in `docs/design/DESIGN.md`). Tickets, orders, audit logging, billing and the CI pipeline are not started (`.github/` is empty). The M1 harness has `implement-feature`, `implement-ui` and the three subagents; `review-code`, `generate-tests` and `investigate-bug` exist as drafts but the README still lists them as open. The README's milestone checklists are the source of truth for what is done.

## Commands

Run two ways (details in `backend/README.md`):

- Everything in Docker: `docker compose --profile full up --build`
- DB in Docker, backend local: `docker compose up -d db`, then `cd backend && ./gradlew bootRun`

Backend, from `backend/`: `./gradlew build` (compile + tests + lint), `./gradlew test`, single test `./gradlew test --tests 'com.crmplatform.CrmApplicationTests'`, `./gradlew ktlintFormat`, `./gradlew ktlintCheck detekt`. Tests use Testcontainers, so Docker must be running. Frontend, from `frontend/` with pnpm (Node is only available via nvm in non-interactive shells, so run `source ~/.nvm/nvm.sh && nvm use` in `frontend/` first): `pnpm dev`, `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test`, single test `pnpm vitest run <file>`, `pnpm generate:api` (backend must be running), `pnpm build`.

Frontend components follow atomic design (`src/components/{atoms,molecules,organisms,templates}`, rules in `src/components/README.md`); shadcn primitives go in `atoms/`. Call the backend only through the generated client in `src/lib/api/` (one wrapper file per module next to `schema.d.ts`).

## What this project is

Two goals: (1) a workspace-based CRM for small businesses (customers/contacts, leads and conversion, deals, activities, support tickets, orders, Stripe subscriptions), and (2) a reusable Claude Code harness (rules, skills, agents, hooks, permissions, MCP) validated on real CRM tasks. Claude Code is the only target agent for now; multi-agent portability (Codex, Cursor, Copilot) is explicitly deferred.

## Planned stack

Kotlin + Spring Boot backend (Spring Data JPA, Spring Security, OpenAPI/Swagger), Next.js + TypeScript frontend, PostgreSQL with Flyway migrations, JUnit 5 + Testcontainers, GitHub Actions, Stripe SDK in test mode.

## Style and hooks

- 2-space indentation everywhere, defined in `.editorconfig` (and `.prettierrc.json` for the frontend).
- `.claude/hooks/format-lint-file.sh` (PostToolUse on Edit/Write) auto-formats the edited file (ktlint for Kotlin; Prettier + ESLint `--fix` for TS/JS) and exits 2 with remaining lint errors. Re-read a file after editing it, since the hook may have rewritten it.
- `.claude/hooks/lint-all.sh` (Stop) runs check-only ktlint/detekt, `pnpm lint`, Prettier and `pnpm typecheck`, and blocks until they pass.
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
- Harness skills in `.claude/skills/`: `implement-feature` (uses the `requirements-analyst`, `pre-review-verifier` and `code-reviewer` agents), `implement-ui`, `review-code`, `generate-tests`, `investigate-bug`. Skills should encode workflows, not duplicate project docs. Rules scoped by path are in `.claude/rules/`.
