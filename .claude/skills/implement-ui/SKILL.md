---
name: implement-ui
description: Build or change any frontend UI (page, component, form, layout, styling, animation) so it matches the project's design system and conventions. Use for every UI task, including the frontend phase of implement-feature.
---

# Implement UI

Every screen must look and behave like the existing ones. The style rules live in one place, `frontend/src/components/README.md` ("Theming and motion"); this skill is the workflow around them. Recipes and canonical example files are in `reference.md`.

## 1. Before writing

- Read the README, `.claude/rules/frontend.md` and `reference.md`.
- Open `docs/design/DESIGN.md` and the mockup for the screen (`docs/design/*.html`, start at `index.html`). Match its layout; compare your screenshot with it before reporting. Without a mockup, follow the layout rules in `DESIGN.md` and say which pattern you copied.
- Inspect `src/components/` and reuse what exists. Add an atom, molecule or token only when nothing fits, and say why in the report.
- Confirm every endpoint and field the UI needs is in `src/lib/api/schema.d.ts`. If not, stop and hand off to `implement-feature` (backend first). Never hand-write API calls or ship a dead control to work around it.

## 2. Build bottom-up

atoms (shadcn primitives go here) -> molecules -> organisms -> templates -> a thin page in `src/app/` that only composes. Dependencies point downward only. Feature organisms load data through a module in `src/lib/api/` (model: `account-panel.tsx`); shared molecules and atoms never fetch. Hiding UI is not authorization.

## 3. Checklist (the rules are in the README; these are what it does not cover)

- Satisfy every bullet of README "Theming and motion".
- Every async action uses `Button loading`. Every data load shows `Skeleton`s shaped like the content, never "Loading…" text.
- Every list or detail view has loading, empty and error states (recipes in `reference.md`).
- One primary action per screen; secondary and Retry actions use `variant="outline"`. Use `size="lg"` for every standalone button; default size only inside dense toolbars.
- No hover-only actions. Icon-only buttons need `aria-label`. Icons come from lucide, never emoji.
- Unauthenticated screens use `AuthLayout`; app screens use `AppShell`. Inline links use `TextLink`. The brand `<h1>` lives in `AppShell`, so a page heading inside content is an `<h2>`.
- Never edit `src/lib/api/schema.d.ts`; regenerate it. New tokens or keyframes go in `globals.css` and get a README line, not a local style.
- `--font-sans` must resolve to `--font-geist-sans`; a self-reference silently falls back to serif.

## 4. Verify (run it, do not claim it)

- From `frontend/` with node on PATH (`source ~/.nvm/nvm.sh && nvm use`): `pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test`, `pnpm build`.
- Add or update Vitest tests for behavior: each state, accessible names, focus. Mock the `src/lib/api` module with `vi.mock`, not `fetch`.
- Look at it using the screenshot recipe in `reference.md`, and compare the screenshot with the matching mockup. List every difference you left in place. State plainly which states you did not capture.

## 5. Report

New or changed components by layer, tokens added, checks run with results, states verified and not verified. Do not commit or push without explicit authorization.
