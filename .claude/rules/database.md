---
paths:
  - "database/**"
  - "backend/**/resources/db/**"
---

# Database rules

- PostgreSQL; all schema changes go through Flyway migrations.
- Never edit an already-applied migration; add a new one.
- Tenant data carries a workspace reference to support isolation.
