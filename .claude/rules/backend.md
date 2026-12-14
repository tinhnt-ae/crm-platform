---
paths:
  - "backend/**"
---

# Backend rules

- Kotlin + Spring Boot modular monolith; keep business logic separate from infrastructure.
- Authorization and business rules are enforced in the backend, never only in the UI.
- Every query and mutation is workspace-scoped.
- Stripe-specific code lives behind a boundary, outside core domain logic.
- Document API contracts through OpenAPI.
- 2-space indentation (`.editorconfig`); ktlint/detekt formatting is applied by hooks after edits.
- Each module's `api/` holds `request/`, `response/` and `mapper/` subpackages. One request or response class per file; controllers declare no DTOs and map through `api/mapper/`.
- User-facing text lives in `src/main/resources/messages.properties`, never in code. The domain throws exceptions that carry only a message key and arguments (`MessageKeyException`); the API layer resolves them with `ApiErrorFactory`. Error codes stay in code.
- Queries go through Spring Data JPA: derived methods, Specifications and projections. No native SQL. A `@Query` is allowed only for something derived methods cannot express (aggregates, atomic bulk updates, join projections) and needs a comment saying why and the user's confirmation.
- Cross-module reads go through the owning module's domain store port (for example `CustomerStore.names`), not its repository or tables.
