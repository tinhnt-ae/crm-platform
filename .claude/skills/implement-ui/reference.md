# implement-ui reference

Copy the pattern from the canonical file instead of inventing a new one. Paths are under `frontend/src/`.

## Canonical examples

| Need                                   | Model                                                                                                        | Notes                                                                                                                                                                   |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Credentials or single-purpose form     | `components/organisms/auth/login-form.tsx` with `molecules/auth-form.tsx` and `molecules/form-field.tsx`          | Fields are config (`name`, `label`, `type`, `autoComplete`, `validate`); the organism supplies `onSubmit` and the footer links. Validators live in `lib/validation.ts`. |
| Confirmation or status after an action | `components/organisms/auth/forgot-password-form.tsx`                                                              | `Card animate` with a `role="status"` `CardContent` and a `TextLink` out.                                                                                               |
| Loading then content                   | `components/organisms/account/account-panel.tsx`                                                                     | `Skeleton` placeholders shaped like the content, then `animate-fade-in`. Buttons use `loading`.                                                                         |
| Page                                   | `app/login/page.tsx`, `app/page.tsx`                                                                         | Compose a template and an organism; no logic.                                                                                                                           |
| Layouts                                | `templates/auth-layout.tsx` (signed out), `templates/app-shell.tsx` (app)                                    | Both include the brand mark; `AppShell` has the skip link and `<main id="main">`.                                                                                       |
| Buttons and links                      | `atoms/button.tsx` (`loading`, `size="lg"`), `buttonVariants` for link-styled buttons, `atoms/text-link.tsx` |                                                                                                                                                                         |
| Tests                                  | `test/auth-form.test.tsx`, `test/app-shell.test.tsx`                                                         | Query by role and label; assert accessible descriptions and focus.                                                                                                      |

## Data views (lists, tables, dialogs)

Parts: `molecules/record-list/`. Model: `organisms/orders/workspace-orders.tsx` (totals, underline tabs, table that becomes two-line rows on mobile, side panel, dialog form, pagination) with `organisms/orders/order-detail.tsx` and `organisms/order-tones.ts`. Page shell: `app/workspaces/[workspaceId]/orders/page.tsx`. Rules are in the README section "App pages and data views". Skeleton, empty and error states keep the page title in place so the layout does not jump.

## Motion utilities (defined in `app/globals.css`)

- `animate-fade-up`: entrance for a card or hero block (220 ms). Use on one container per view.
- `animate-fade-in`: content swapping in after a skeleton (150 ms). The rail never animates on a page change.
- `animate-pop-in`: a menu growing from its trigger; pair it with an `origin-*` class.
- `animate-appear-late`: on the `role="status"` container of a skeleton; it shows only when loading takes over 150 ms.
- `animate-shake`: applied by `aria-invalid` on inputs; do not add elsewhere.
- `animate-shimmer`: skeleton pulse only.
- Stagger a list with `stagger` and `data-entering` on the container and `animate-fade-up` on its children; a single second block takes `[animation-delay:60ms]`.

## State recipes

- **Loading:** a `role="status"` container with an `aria-label`, holding `Skeleton`s with the same shape and count as the real content (about 3 rows for a list). Content then enters with `animate-fade-in`.
- **Empty:** on a list page, centred on the sheet without a card; elsewhere a `Card animate`. Use a square `bg-muted` icon badge (`aria-hidden`), a short sentence saying what is missing and why it matters, and one primary `size="lg"` action. The action must lead somewhere that exists; do not ship a dead button.
- **Error:** where the content would be, `role="alert"` with an `AlertCircle` icon, a plain message (never raw API text or stack), and a `variant="outline"` Retry button that uses `loading` while retrying. A 401 goes to `/login`; other failures show the error state.

## Visual check (headless Chrome)

`pnpm exec next start -p <free port>`, then `"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --hide-scrollbars --window-size=1440,900 --virtual-time-budget=3000 --screenshot=<scratchpad>/x.png http://127.0.0.1:<port>/<route>`, repeat at 500 px wide (headless Chrome cannot go narrower, so 390 px stays unverified). Open each image and look at it. Loading, empty and error states need the data layer stubbed; if you cannot capture them, say so. Stop the server you started.

## Scale

- Type: `text-xs`/`text-sm`/`text-base`/`text-xl`/`text-4xl` (12/14/16/20/36). Body copy and input text 16 px minimum on mobile; secondary text (errors, helper text, links) may be `text-sm`. Page titles `font-semibold tracking-tight`.
- Spacing: Tailwind 4 and 8 px steps (`gap-3`, `gap-4`, `p-6`). Page content width `max-w-5xl` signed out and `max-w-6xl` inside the app shell with a sidebar; forms and status cards `max-w-md`.
- Radii and shadows come from tokens (`rounded-lg`, `rounded-2xl` cards, `shadow-sm`/`shadow-md`).

## New screens that do not exist yet

When the first list, detail, table or empty-state organism is built, make it the canonical example: add it to this table, and give it a skeleton, an empty state (icon, one sentence, one primary action), an error state with a retry, and a test for each.
