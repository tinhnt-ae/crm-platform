---
name: implement-ui
description: Build or change any frontend UI (page, component, form, layout, styling, animation) so it matches the project's design system and conventions. Use for every UI task, including the frontend phase of implement-feature. It says when to load ui-design, ui-motion and review-ui.
---

# Implement UI

Every screen must look and behave like the existing ones. This skill is the order of work. Three others hold the detail; load each at its step:

| Skill       | Holds                                                      | Load it                                                       |
| ----------- | ---------------------------------------------------------- | ------------------------------------------------------------- |
| `ui-design` | Surfaces, colour, size, wording; recipes and files to copy | Always, before the first edit                                 |
| `ui-motion` | Whether and how things move                                | When a transition, dialog, menu, drag or skeleton is involved |
| `review-ui` | Style check, pictures of every state, measurements         | Always, before you report                                     |

The rules themselves live in one place, `frontend/src/components/README.md`. If a skill and the README disagree, the README wins; say so in the report. If the user asks for something that breaks a rule, do it and update the README in the same change.

## 1. Before writing

- Read the README, `.claude/rules/frontend.md` and `ui-design`.
- Read `docs/design/DESIGN.md`, and the mockup of the screen if there is one (`docs/design/*.html`): it gives the content and structure, while the look comes from the rules and the Orders screen.
- Open the file you will copy (`ui-design/recipes.md`, "Files to copy") and what already exists in `src/components/`. Add an atom, molecule or token only when nothing fits, and say why in the report.
- Every endpoint and field must be in `src/lib/api/schema.d.ts`. If not, stop and hand off to `implement-feature` (backend first). Never hand-write an API call or ship a control that does nothing.
- This Next.js version differs from what you may remember: read `frontend/AGENTS.md` before using a framework API you have not seen in this code.
- Write the four lines of "Before you move on" in `ui-design`. If the choice of surface is not obvious, ask the user.

## 2. Build bottom-up

atoms (shadcn primitives go here) -> molecules -> organisms -> templates -> a thin page in `src/app/` that only composes. Dependencies point downward only. Organisms load data through `src/lib/api/`; atoms and molecules never fetch, they take a callback. About 200 lines per file, one folder per module.

Build the states together with the screen, not afterwards: loading, empty, nothing matching, error, busy, and a role that cannot write. Hiding a control is not authorization.

## 3. Rules people forget

- One filled button per screen or dialog. Every async button uses `loading`.
- Icon-only buttons have an `aria-label` with the name of the record. Nothing appears only on hover.
- The brand is the `h1` in `AppShell`, so a page title is an `h2`.
- A new kind of customer choice uses `CustomerField` or `CustomerCombobox`, never a `Select` with every customer.
- Never edit `src/lib/api/schema.d.ts`; regenerate it. New tokens and keyframes go in `globals.css`, for light and dark, with a line in the README.
- `--font-sans` must resolve to `--font-geist-sans`; a self-reference silently falls back to serif.

## 4. Verify

- Add or update Vitest tests for behaviour: each state, accessible names, focus, roles. Mock the `src/lib/api` module with `vi.mock`, not `fetch`.
- Follow `review-ui` from start to end. Open the pictures.

## 5. Report

What changed by layer, the screen you copied, tokens or components added and why, each check with its result, what you did not check, and problems you noticed but left alone. Do not commit or push without explicit authorization.

If you built the first of a kind (a timeline, a chart, tabs in a page), add it to "Files to copy" in `ui-design/recipes.md`.
