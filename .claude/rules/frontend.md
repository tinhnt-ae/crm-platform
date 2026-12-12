---
paths:
  - "frontend/**"
---

# Frontend rules

- Next.js + TypeScript.
- 2-space indentation (`.editorconfig`); Prettier/ESLint fixes are applied by hooks after edits.
- Hiding a component is not authorization; the backend must enforce every permission.
- Do not grant subscription access based on a Stripe checkout redirect; rely on backend state.
