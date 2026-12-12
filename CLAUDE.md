# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project status

The repo currently contains only `README.md` (the project spec). No backend, frontend, build tooling, tests or CI exist yet, so there are no build/lint/test commands. Current focus is **M1 — Claude Code Harness**, before any CRM code. When you add tooling, add its commands here, including how to run a single test.

The README's directory layout (`backend/`, `frontend/`, `database/`, `docs/`, `scripts/`, `.claude/{rules,skills,agents,hooks,settings.json}`, `.github/workflows/`) is the *intended* structure. Create directories incrementally; don't scaffold them all up front.

## What this project is

Two goals: (1) a workspace-based CRM for small businesses (customers/contacts, leads and conversion, deals, activities, support tickets, orders, Stripe subscriptions), and (2) a reusable Claude Code harness (rules, skills, agents, hooks, permissions, MCP) validated on real CRM tasks. Claude Code is the only target agent for now; multi-agent portability (Codex, Cursor, Copilot) is explicitly deferred.

## Planned stack

Kotlin + Spring Boot backend (Spring Data JPA, Spring Security, OpenAPI/Swagger), Next.js + TypeScript frontend, PostgreSQL with Flyway migrations, JUnit 5 + Testcontainers, GitHub Actions, Stripe SDK in test mode.

## Style and hooks

- 2-space indentation everywhere, defined in `.editorconfig` (and `.prettierrc.json` for the frontend).
- `.claude/hooks/format-lint-file.sh` (PostToolUse on Edit/Write) auto-formats the edited file (ktlint for Kotlin; Prettier + ESLint `--fix` for TS/JS) and exits 2 with remaining lint errors. Re-read a file after editing it, since the hook may have rewritten it.
- `.claude/hooks/lint-all.sh` (Stop) runs check-only ktlint/detekt, `npm run lint`, Prettier and `tsc --noEmit`, and blocks until they pass.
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
