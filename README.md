# CRM Platform

A modular CRM platform built with Kotlin, Spring Boot, Next.js, and PostgreSQL — developed using a structured Claude Code engineering workflow.

This project has two primary objectives:

1. Build a practical CRM platform that demonstrates backend and full-stack engineering capabilities.
2. Develop a reusable Claude Code Harness that makes AI-assisted software development more reliable, structured, and maintainable.

The project also serves as a practical learning environment for Agent Engineering concepts, including context management, agent workflows, skills, tools, permissions, and evaluation.

---

## 1. Project Vision

CRM Platform is a workspace-based customer relationship management application designed for small businesses.

It provides a foundation for managing customers, leads, sales opportunities, activities, support tickets, and orders.

The platform will also include workspace subscription management through Stripe test mode.

Beyond the application itself, the repository is used to develop and validate an AI-assisted engineering workflow using Claude Code.

The goal is not simply to generate code with AI. It is to establish a repeatable development process in which an AI coding agent can:

- Understand project architecture and engineering conventions.
- Analyze requirements before implementation.
- Break down work into manageable tasks.
- Implement changes within defined boundaries.
- Generate and execute relevant tests.
- Review its own changes against acceptance criteria.
- Respect repository instructions and execution permissions.

## 2. Project Objectives

### Objective A — Build a CRM Platform

Deliver a modular monolithic application with:

- Workspace and user management.
- Role-based access control.
- Customer and contact management.
- Lead management and conversion.
- Sales opportunity management.
- Activity tracking.
- Support ticket management.
- Order management.
- Workspace subscription and billing.

### Objective B — Build a Claude Code Harness

Establish a structured AI development environment using Claude Code native capabilities.

The harness should provide:

- Project-level instructions and context.
- Scoped engineering rules.
- Reusable skills and workflows.
- Specialized agents where justified.
- Hooks and permission controls.
- MCP tool integrations.
- Context and memory management.
- Testing and evaluation procedures.

### Objective C — Validate AI-Assisted Development

Use real CRM development tasks to evaluate whether the harness improves:

- Requirement adherence.
- Implementation consistency.
- Code quality.
- Test reliability.
- Security and permission compliance.
- Development efficiency.
- Human reviewability.

---

## 3. Technology Stack

| Layer | Technology |
|---|---|
| Frontend | Next.js, TypeScript |
| Backend | Kotlin, Spring Boot |
| Database | PostgreSQL |
| Database Migration | Flyway |
| ORM | Spring Data JPA |
| Authentication | Spring Security |
| API Documentation | OpenAPI / Swagger |
| Billing | Stripe SDK (Test Mode) |
| AI Development | Claude Code |
| Testing | JUnit 5, Testcontainers |
| CI/CD | GitHub Actions |

The architecture starts as a modular monolith. Additional infrastructure should only be introduced when justified by actual requirements.

## 4. High-Level Architecture

```text
crm-platform/
├── CLAUDE.md
├── .claude/
│   ├── rules/
│   ├── skills/
│   ├── agents/
│   ├── settings.json
│   └── hooks/
├── frontend/
├── backend/
├── database/
├── docs/
│   ├── product/
│   ├── architecture/
│   ├── decisions/
│   └── engineering/
├── scripts/
├── .github/
│   └── workflows/
└── README.md
```

This is the intended logical structure. Directories and configuration files should be introduced incrementally as the harness is implemented.

### Architecture Principles

- Modular monolith before microservices.
- Clear separation of business logic and infrastructure.
- Backend owns authorization and business rules.
- Workspace-level data isolation.
- Database schema changes managed through Flyway.
- API contracts documented through OpenAPI.
- Automated tests are required for critical business behavior.
- External integrations are isolated behind appropriate boundaries.
- AI-generated changes must remain reviewable.

## 5. CRM Functional Scope

### Core Modules

| Module | Description | Priority |
|---|---|---|
| Workspace Management | Workspace creation, membership, roles, settings | P0 |
| Customer Management | Customer and contact records | P0 |
| Lead Management | Lead lifecycle, ownership, conversion | P0 |
| Deal Management | Sales opportunities and pipeline stages | P1 |
| Activity Management | Notes, calls, meetings, tasks | P1 |
| Support Management | Tickets, messages, priorities, assignments | P1 |
| Order Management | Orders, order items, statuses | P1 |
| Subscription & Billing | Workspace plans and Stripe integration | P1 |
| Audit & Integration | Audit records and integration event tracking | P0/P1 |

P0 represents the foundation required before expanding the application. P1 modules follow after the foundation is validated.

### Initial User Roles

- Workspace Owner
- Admin
- Sales
- Support
- Viewer

Authorization must be enforced by the backend, not merely by hiding frontend components.

### Module Acceptance Scope

What "done" means for each module. Every module is workspace-scoped, enforces roles on the backend, archives instead of hard-deleting, is documented in OpenAPI and has workspace isolation tests.

| Module | Done when |
|---|---|
| Customers & Contacts | Customer CRUD and archive; contacts belong to one customer; list, paging and status filter; plan limit on active customers. |
| Leads | Fields: name, email, phone, company, source, status (NEW, CONTACTED, QUALIFIED, LOST), owner, notes. Paged list with status tabs and counts, filters (status, source, owner, unassigned) and search; archive. **Conversion**: a lead becomes a customer plus a primary contact in one transaction, is marked CONVERTED, links to the new customer, and cannot be converted twice. |
| Deals | Deal tied to a customer (and optionally a contact and the originating lead); fixed pipeline stages (e.g. PROSPECTING, PROPOSAL, NEGOTIATION, WON, LOST); amount, expected close date, owner; board or list by stage; stage change history. |
| Activities | Note, call, meeting and task attached to a lead, deal, customer or ticket; tasks have an assignee, due date and done state; a timeline per record. |
| Support | Ticket tied to a customer; status, priority, assignee; threaded messages; list filters by status, priority and assignee. |
| Orders | Order tied to a customer (and optionally a won deal) with line items, totals computed on the server and a status lifecycle. |
| Audit | Append-only record of who changed what and when for create, update, archive, conversion, stage change and role change; readable by Owner and Admin. |

### Key Flows

1. **Lead to customer**: lead is QUALIFIED, then converted. The customer and contact are created, the lead keeps a link to them, and an optional deal can be opened at the same time.
2. **Deal to order**: a deal reaching WON can produce an order for the same customer.
3. **Customer 360**: a customer page shows its contacts, deals, open tickets, orders and activity timeline.
4. **Ticket handling**: a ticket is opened for a customer, assigned, discussed through messages and closed; each step is an activity and an audit record.

### Later (Not in the Current Scope)

Dashboard and reporting (pipeline value, leads by status, open tickets), global search, CSV import and export, tags or custom fields, and reminders or notifications. These are deliberately outside M2 and need a validated requirement before they are added.

## 6. Subscription and Billing

The application will demonstrate SaaS subscription management using Stripe test mode.

Initial plans:

| Plan | Member Limit | Customer Limit |
|---|---:|---:|
| Free | 2 | 100 |
| Pro | 10 | 2,000 |

These are demonstration quotas, not commercial pricing commitments.

Expected workflow:

1. Workspace owner selects a subscription plan.
2. Backend creates a Stripe Checkout Session.
3. User completes checkout through Stripe-hosted checkout.
4. Stripe sends a webhook event.
5. Backend verifies the webhook signature.
6. Backend processes the event idempotently.
7. Subscription state is synchronized.
8. Backend enforces the corresponding plan entitlements.

Important constraints:

- Use Stripe test mode only.
- Never store card numbers or CVC values.
- Verify webhook signatures.
- Protect against duplicate webhook events.
- Do not grant subscription access based solely on frontend redirects.
- Keep Stripe-specific implementation outside core business logic.

## 7. Claude Code Development Harness

Claude Code is the first and only target platform for the initial harness implementation.

The objective is to create a reliable engineering workflow before considering other coding agents.

### Harness Components

| Component | Responsibility |
|---|---|
| `CLAUDE.md` | Main project instructions and context |
| Rules | Scoped engineering standards |
| Skills | Reusable development workflows |
| Agents | Specialized responsibilities when needed |
| Hooks | Automated checks around agent actions |
| Permissions | Control access to tools and operations |
| MCP | External tools and integrations |
| Context Management | Manage relevant project information |
| Evaluation | Measure workflow quality and reliability |

### Initial Skills

- `implement-feature`: Analyze and implement a feature.
- `review-code`: Review changes against engineering standards.
- `generate-tests`: Identify and implement relevant tests.
- `investigate-bug`: Reproduce, analyze, and diagnose defects.

Skills should encode repeatable workflows rather than duplicate large amounts of project documentation.


### Development Workflow

The development process follows this lifecycle:

```mermaid
flowchart TD
    A[Requirement] --> B[Analyze Requirements]
    B --> C[Inspect Repository and Context]
    C --> D[Create Implementation Plan]
    D --> E{Plan Approved?}

    E -->|No| B
    E -->|Yes| F[Implement Changes]

    F --> G[Run Tests]
    G --> H{Tests Passed?}

    H -->|No| I[Investigate and Fix]
    I --> G

    H -->|Yes| J[Review Code and Security]
    J --> K{Review Passed?}

    K -->|No| I
    K -->|Yes| L[Verify Acceptance Criteria]

    L --> M{All Criteria Met?}
    M -->|No| I
    M -->|Yes| N[Human Review and Approval]
    N --> O[Complete Milestone]
```

**Workflow principles:**

1. Analyze requirements before implementation.
2. Inspect existing code and project conventions.
3. Obtain approval for the implementation plan.
4. Keep implementation changes bounded.
5. Execute relevant tests and review security.
6. Verify every acceptance criterion.
7. Require human approval before considering the work complete.


AI agents must not silently expand scope, bypass security requirements, or claim successful verification without executing the relevant checks.

## 8. Project Milestones

The project is organized into four major milestones.

### M1 — Claude Code Harness

**Goal:** Establish a reliable Claude Code development workflow.

- [ ] Review Claude Code capabilities and configuration.
- [x] Define project-level instructions in `CLAUDE.md`.
- [ ] Define engineering standards.
- [x] Create scoped rules.
- [x] Design the initial skill structure.
- [x] Implement `implement-feature`.
- [ ] Implement `review-code`.
- [x] Implement `generate-tests`.
- [ ] Implement `investigate-bug`.
- [x] Configure agent permissions.
- [x] Configure hooks for relevant automated checks.
- [x] Evaluate whether specialized agents are necessary.
- [ ] Configure required MCP integrations.
- [x] Define context management conventions.
- [x] Test the complete development workflow on a sample task.
- [ ] Document limitations and known failure cases.

**Definition of Done:**

- Claude Code can understand the repository structure and engineering conventions.
- A feature can go through analysis, planning, implementation, testing, and review.
- The workflow respects defined permissions and scope boundaries.
- Relevant checks are executed and their results are reported accurately.
- The workflow is documented and repeatable.

### M2 — CRM Foundation

**Goal:** Build the core CRM application using the established Claude Code Harness.

- [x] Initialize backend project.
- [x] Initialize frontend project.
- [x] Configure PostgreSQL.
- [x] Configure Flyway migrations.
- [x] Implement authentication.
- [x] Implement workspace management.
- [x] Implement workspace membership and roles.
- [x] Implement workspace-level authorization.
- [x] Implement customer management.
- [x] Implement contact management.
- [x] Implement lead management.
- [x] Implement lead conversion.
- [x] Implement deal management.
- [x] Implement activity management.
- [x] Implement support ticket management.
- [x] Implement order management.
- [x] Implement audit logging. (Backend only: append-only trail written by the services and an Owner/Admin listing endpoint; no frontend screen yet.)
- [x] Implement per-workspace integration API keys. (`X-Api-Key` on workspace data routes, Owner/Admin management in Settings; see `docs/decisions/0011-integration-api-keys.md`.)
- [x] Make creates safe to retry and link orders to their source. (`Idempotency-Key` on customer, order, activity, ticket and ticket message creates, and `externalRef` on orders; see `docs/decisions/0012-idempotent-creates.md` and `0010-orders.md`.)
- [x] Configure OpenAPI documentation.
- [x] Add unit and integration tests. (Integration tests with Testcontainers for every backend module; frontend Vitest tests for every screen. Pure unit tests exist only for member policy, roles, rate limiting and order rules.)
- [x] Add workspace isolation tests. (Workspaces, members, customers, contacts, leads, deals, activities, tickets, orders, audit, API keys and idempotency keys.)
- [x] Configure CI pipeline. (`.github/workflows/ci.yml`: backend lint and tests, frontend lint, format, typecheck, tests and build.)
- [x] Document local development setup. (`backend/README.md` and `frontend/README.md`.)

**Definition of Done:**

- Core CRM workflows operate end to end.
- Workspace data isolation is verified.
- Critical business rules have automated tests.
- API documentation is available.
- The application can be started locally using documented instructions.
- CI executes the required verification checks.

### M3 — Subscription and Billing

**Goal:** Demonstrate SaaS subscription management with Stripe.

- [ ] Define subscription and entitlement domain models.
- [ ] Configure Stripe test environment.
- [ ] Implement Stripe customer creation.
- [ ] Implement Checkout Session creation.
- [ ] Implement webhook signature verification.
- [ ] Implement duplicate event protection.
- [ ] Synchronize subscription status.
- [ ] Implement plan entitlement enforcement.
- [ ] Implement billing history.
- [ ] Test successful checkout.
- [ ] Test invalid webhook signatures.
- [ ] Test duplicate webhook events.
- [ ] Test subscription lifecycle scenarios.
- [ ] Document Stripe test setup.

**Definition of Done:**

- Checkout works in Stripe test mode.
- Webhook processing is secure and idempotent.
- Subscription state is managed by the backend.
- Plan limits are enforced by backend business logic.
- Critical billing scenarios are covered by automated tests.

### M4 — Portfolio Release

**Goal:** Prepare the CRM and engineering workflow for technical demonstration.

- [ ] Review architecture and technical documentation.
- [ ] Review security and authorization boundaries.
- [ ] Run the full automated test suite.
- [ ] Resolve release-blocking defects.
- [ ] Prepare demonstration data.
- [ ] Prepare application screenshots.
- [ ] Record a CRM feature walkthrough.
- [ ] Document the Claude Code Harness architecture.
- [ ] Demonstrate a complete AI-assisted development workflow.
- [ ] Publish a clear project README and setup guide.
- [ ] Prepare portfolio case study.

**Definition of Done:**

- A reviewer can understand the project purpose and architecture.
- The application can be demonstrated reliably.
- The engineering workflow can be demonstrated with a real development task.
- Technical decisions and limitations are documented.

---

## 9. Future Direction: Multi-Agent Portability

Multi-platform support is intentionally deferred.

After the Claude Code Harness is stable and validated, the project may evaluate:

- OpenAI Codex
- Cursor
- GitHub Copilot
- Google Antigravity

The future objective is to reuse engineering standards, specifications, and workflows across different coding agents while adapting platform-specific configuration where necessary.

This is not part of the initial delivery scope.

## 10. Non-Goals

The initial project will not attempt to:

- Recreate Salesforce or other enterprise CRM platforms.
- Build a microservices architecture.
- Introduce Kubernetes or complex DevOps infrastructure without a concrete need.
- Implement real payment processing in production.
- Build a general-purpose autonomous AI platform.
- Support every coding agent from day one.
- Introduce RAG, vector databases, Kafka, or Redis without a validated requirement.

## 11. Engineering Principles

1. Understand before implementing.
2. Inspect existing code and conventions before modifying them.
3. Keep changes small, coherent, and reviewable.
4. Define acceptance criteria before implementation.
5. Verify behavior through executable tests.
6. Protect business logic and security boundaries.
7. Do not introduce abstractions without a clear use case.
8. Keep human approval for consequential changes.
9. Do not commit or push changes without explicit authorization.
10. Document important architectural decisions.

## 12. Current Project Status

| Milestone | Status |
|---|---|
| M1 — Claude Code Harness | In progress |
| M2 — CRM Foundation | Done pending first CI run (all CRM modules, tests and CI workflow in place) |
| M3 — Subscription and Billing | Not started |
| M4 — Portfolio Release | Not started |

**Current focus:** M1 — Claude Code Harness, with the parts of M2 that the harness depends on (project scaffold, code conventions, lint and test tooling) running in parallel.

The immediate priority is to establish a working development workflow with Claude Code. Authentication (backend and a minimal frontend, see `docs/decisions/0001-authentication.md`) was built ahead of that plan and served as the first real task for the harness; its review rounds shaped the staged `implement-feature` workflow. Workspace management (create, list, view, rename, a switcher and the reusable `WorkspaceAccess` check, see `docs/decisions/0002-workspaces.md`) was then built as the first full run of the staged workflow. Membership and roles followed as the second run of the workflow (`docs/decisions/0003-workspace-members.md`): add an existing user by email, change roles under an Owner/Admin policy, leave or remove, and a last-Owner rule that holds under concurrent requests. The same change fixed the logo sending a signed-in user back to the public page. Customers, contacts, leads and conversion, deals, activities, support tickets, orders and audit logging followed, each with workspace isolation tests. Email invitations and an audit log screen are still open.

M1 status: `CLAUDE.md`, scoped rules, the skill structure and the lint/format hooks are in place.

- `implement-feature` is a staged workflow with a context policy: a read-only `requirements-analyst`, implementation by the main agent, a read-only `pre-review-verifier`, then `code-reviewer`. It has now been run end to end twice (workspace management, then membership and roles) with the real agents. After run 2 the review stages were made cheaper: one review bundle per stage, `code-reviewer` only for high-risk changes (authorization, concurrency, migrations, security, billing), one re-check round, and the reviewer no longer re-reads tests the verifier covered. A dry run cut the two stages' weighted cost by about 32% (one sample; see `docs/agent-evaluation.md`). A later seeded-bug benchmark (`docs/benchmark/README.md`) found that the verifier added about 2.4x whole-session cost without finding more defects than `code-reviewer` alone on single-stack changes, so the verifier now runs only for large changes (both stacks or more than 8 criteria) and `code-reviewer` runs on every non-lightweight change, reading the tests itself when the verifier is skipped. Caveats: the Skill tool loaded a stale copy of the skill, so the file on disk was followed by hand, and orchestration is prompt-driven rather than enforced.
- `implement-ui` keeps UI work consistent with the design system (an addition to the four planned skills). It loads `ui-design` (what a screen looks like and which file to copy), `ui-motion` (what may move and how) and `review-ui` (a style check, and pictures of every state with made-up data).
- `generate-tests` was first run on the order module (rule unit tests and extra isolation tests) and then rewritten from what that run lacked: picking the test level, the existing `*Client` and `WorkspaceClient` helpers, a role and isolation checklist, and reading counts from the JUnit XML. The rewritten version has not been run yet. `review-code` and `investigate-bug` are still skeletons that have not been run on a real task.
- Hooks also block edits to a Flyway migration already on `main` and to the generated `schema.d.ts` (`guard-protected-files.sh`), and CI mirrors the local checks.
- Agent permissions: project rules deny reading `.env` files, keys and `secrets/` and destructive git/rm commands, ask before commit, push and `gh pr`, and allow only exact check commands. The subagents have tool allowlists and a read-only Bash guard hook that also blocks secret paths. The deny rule was verified to bind subagents.
- Local token-usage tracking records usage per agent (`docs/usage-tracking.md`). The agent evaluation (`docs/agent-evaluation.md`) covers two feature runs and one dry run of the leaner review flow. All three agents are kept; the open questions are whether a fresh session loads the updated verifier prompt and whether the risk-based skip ever hides a defect, which needs more features. `./scripts/usage-report.sh --group-by instance` gives per-run raw and weighted figures.
- `review-code` and `investigate-bug` were not part of that run. Engineering standards, MCP integrations and the limitations document are not started.

---

## 13. Success Criteria

The project is successful when it demonstrates both:

**Software Engineering Capability**

- A working CRM application.
- Sound backend architecture.
- Secure workspace isolation.
- Reliable database migrations and APIs.
- Automated tests and CI.
- A working Stripe subscription integration in test mode.

**AI Engineering Capability**

- A structured Claude Code Harness.
- Reusable skills and controlled agent workflows.
- Reliable context and permission management.
- Measurable evaluation of AI-generated changes.
- A documented, reproducible AI-assisted engineering process.

The final deliverable is not just a CRM application. It is a CRM application built through a documented and validated AI-assisted engineering workflow.
