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
