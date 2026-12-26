---
paths:
  - "frontend/**"
---

# Frontend rules

- Next.js + TypeScript.
- 2-space indentation (`.editorconfig`); Prettier/ESLint fixes are applied by hooks after edits.
- Hiding a component is not authorization; the backend must enforce every permission.
- Do not grant subscription access based on a Stripe checkout redirect; rely on backend state.
- Atomic design: `src/components/{atoms,molecules,organisms,templates}`; dependencies point downward only. shadcn primitives live in `atoms/`. See `frontend/src/components/README.md`.
- Pages in `src/app/` only compose templates/organisms; no business logic there.
- Call the backend only through the generated client in `src/lib/api/` (regenerate with `pnpm generate:api`).
- Use pnpm. Node is only on PATH via nvm; the hooks handle this, but shell commands may need `source ~/.nvm/nvm.sh && nvm use` (run in `frontend/`, reads `.nvmrc`).
- UI work follows the `implement-ui` skill, which loads `ui-design`, `ui-motion` and `review-ui`, and `frontend/src/components/README.md` (Theming and motion), so every screen shares one style.
