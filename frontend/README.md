# Frontend

Next.js (App Router) + TypeScript, Tailwind CSS 4, shadcn/ui, Vitest + Testing Library. Package manager: pnpm. Node 20.9+ (`.nvmrc` pins 22).

## Setup

```bash
cd frontend
cp .env.example .env.local   # optional; defaults to http://localhost:8080
pnpm install
pnpm dev                     # http://localhost:3000
```

The backend runs separately (see `backend/README.md`): `docker compose up -d db` then `cd backend && ./gradlew bootRun`, or `docker compose --profile full up --build`.

## Scripts

| Command                             | What it does                                                                                                  |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `pnpm lint` / `pnpm lint:fix`       | ESLint                                                                                                        |
| `pnpm format` / `pnpm format:check` | Prettier (2 spaces, see root `.editorconfig`)                                                                 |
| `pnpm typecheck`                    | `next typegen` + `tsc --noEmit`                                                                               |
| `pnpm test` / `pnpm test:watch`     | Vitest                                                                                                        |
| `pnpm build`                        | Production build                                                                                              |
| `pnpm generate:api`                 | Regenerate `src/lib/api/schema.d.ts` from the running backend (`/v3/api-docs`, public in the `local` profile) |

Run one test file: `pnpm vitest run src/test/app-shell.test.tsx`.

## Structure

- `src/app/` routing only; pages compose templates and organisms.
- `src/components/{atoms,molecules,organisms,templates}/` atomic design, rules in `src/components/README.md`. `shadcn add <name>` writes into `atoms/` (alias set in `components.json`).
- `src/lib/api/` typed backend client (`openapi-fetch`); call the backend only through it.
- `src/test/` Vitest setup and tests.

Authorization is enforced by the backend. The UI must not be the permission check.
