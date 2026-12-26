# Components (atomic design)

| Layer        | Contains                                                               | Rules                                                                                            |
| ------------ | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `atoms/`     | Smallest UI pieces: shadcn/ui primitives (button, input, label, card). | No domain knowledge, no data fetching. `shadcn add` writes here (see `components.json`).         |
| `molecules/` | A few atoms working together (e.g. `FormField`, `AuthForm`).           | Stateless or local UI state only.                                                                |
| `organisms/` | Larger sections (header, sidebar, data table, customer form).          | Feature organisms may load data via `src/lib/api/` (see `AccountPanel`); shared ones take props. |
| `templates/` | Page layouts that place organisms (e.g. `AppShell`).                   | Layout only.                                                                                     |

Pages live in `src/app/` and only compose templates and organisms. Dependencies point downward only:
pages -> templates -> organisms -> molecules -> atoms. Authorization is enforced by the backend; the UI never acts as the permission check.

A component may compose others from its own layer (e.g. `AuthForm` uses `FormField`), as long as there are no cycles.

## Theming and motion

- Colours, radii, shadows and motion come from tokens in `src/app/globals.css`. Use semantic tokens (`bg-primary`, `text-muted-foreground`), never raw colours in components.
- Colour carries meaning, not decoration: `primary` is for the one main action, the current selection and focus. Everything else is neutral, with borders instead of shadows; only things that float (dialogs, menus, tooltips) have a shadow.
- Show who a record belongs to before saying it: a list row starts with `PersonCell`, a name in a panel or on a card is `PersonName`, and a person a record is assigned to is `Assignee` (avatar with the email in a tooltip; an empty circle means nobody). A workspace is a square `Avatar`. The colour comes from the name (`src/lib/avatar.ts`, tokens `--avatar-bg` and `--avatar-fg`); don't pick one by hand.
- Write as little as possible. No description that repeats a dialog's title, one short sentence in an empty state, and no "(optional)": pass `required` to the fields that are. Keep the sentences someone needs before acting (a key shown once, access lost, what cannot be undone).
- Build a record form from `FormField`, `SelectField`, `TextAreaField`, `DateField` and `FormFooter`, with `useFormRequest`.
- Pick a customer with `CustomerField` in a form and `CustomerCombobox` in a toolbar, both given `useCustomerSearch`. Never load every customer into a `Select`: a workspace can have thousands. A record that only has a customer id gets the name from `getCustomerChoice`.
- Animate only `transform` and `opacity`. Entrances and state changes take 150-250 ms with `--motion-out`, something that moves from one place on screen to another uses `--motion-move`, side panels use `--motion-panel`, and an exit is faster than its entrance; `animate-shake` (320 ms) and `animate-shimmer` (looping skeleton pulse) are the only exceptions. Use the shared utilities (`animate-fade-up`, `animate-fade-in`, `animate-pop-in` for a menu growing from its trigger, `animate-appear-late` for a skeleton, `animate-shake`, `animate-shimmer`); don't add per-component durations.
- Every motion has a reason. A page's rows follow each other in once (`stagger` with `data-entering`, 140 ms in all; `RecordTable` does it). The highlight in the rail and under the tabs slides to the new choice (`useActiveIndicator`). A dropped deal settles from under the pointer (`useCardMotion`). Keyboard moves on the board stay instant. Nothing blocks a click while it plays, and nothing scales in from below 0.97.
- Every screen follows the same pattern: a skeleton uses `animate-appear-late`; what replaces it, an empty state or a card uses `animate-fade-up`; a confirmation or an error that appears in place uses `animate-fade-in`; a menu grows from its trigger and leaves the way it came.
- Changing page never redraws the rail: `AppShell`, the switcher and `WorkspaceProvider` live in `app/workspaces/[workspaceId]/layout.tsx`, and a page draws only its section. A skeleton stays invisible for 150 ms, so a quick answer does not flash.
- The `prefers-reduced-motion` block in `globals.css` drops movement globally and keeps fades and colour changes; don't rely on animation to convey state.
- Interactive targets are at least 44 px on forms and standalone buttons (`size="lg"`, `h-11` inputs) and at least 24 px for inline links (`TextLink`), with a visible focus ring.
- Forms: visible labels, validate on blur and submit (and re-validate on change once an error shows), keep entered values, errors are linked with `aria-describedby`, and the submit button is disabled only while the request is in flight (`loading`).
- `cn` merges conflicting Tailwind classes: the later one wins, so a `className` passed to an atom can override its base. Still prefer a variant when an override repeats.
- Keep a file to about 200 lines and the files of one module in one folder: `organisms/<module>/` holds the page (`workspace-orders.tsx`), its `*-table`, `*-dialog` and `*-toolbar`, and the hooks with its data and actions (`use-order-list.ts`, `use-order-dialog.ts`). Hooks shared by modules are in `src/hooks/`.
- Workflow for agents: the `implement-ui` skill, with `ui-design` (choices and recipes), `ui-motion` and `review-ui` (style check and pictures) in `.claude/skills/`. This file holds the rules; the skills must not contradict it.

## App pages and data views

Every page follows the rules below. Build a new list from the parts in `molecules/record-list/`, as `organisms/orders/workspace-orders.tsx` does.

- The workspace layout uses `AppShell` with `switcher` (`WorkspaceSwitcher inRail`), `sidebar` (`WorkspaceNav`) and `account` (`AccountLink`): a tinted rail on the left and one white sheet for the content. Below `md` the rail becomes a top bar with a Menu button (`NavMenu`). Content is left-aligned and `max-w-6xl` by default; the workspace layout passes `wide` to use the full width. Never a stack of narrow centred cards.
- Each workspace section is its own route (`/workspaces/[id]/customers`, `/members`, `/settings`). `WorkspaceProvider` loads the workspace, and `WorkspaceDetail` shows one section of it; each section draws its own header. The caller's role is under the workspace name in the rail, not repeated on every page.
- Settings is a stack of sections on the sheet, each with an `h3` and a line between them, never a card per section. A secondary action there is `variant="outline"`.
- `Card` is only for pages on the tinted background, outside a workspace (Workspaces, Account, signed-out forms): one card per page, nothing nested in it.
- A list of records is built from `molecules/record-list/` (header, toolbar, notice, table, empty, error, skeleton and pages) and sits directly on the sheet, with no `Card` around it: `h2` title and one primary action, key totals as one line of text where there are any, then tabs (`SegmentedControl variant="underline"`) with search and filters, a `Table`, then pagination. Rows run to the edges of the sheet with `-mx-(--gutter)`, a variable `AppShell` sets.
- The Deals board uses the same header, totals and filter. Its stages are plain columns divided by a line (no tinted boxes) that scroll sideways when they do not fit; below `md` they stack as groups of rows. Activities are groups of rows under a tinted `h3` band. In both, a click on the card or row opens its edit form in the side panel.
- Below `md` a table row becomes two or three short lines, never a sideways scroll: `RecordRow` is a grid there, so place each `RecordCell` in it. Changing `display` drops table semantics, so these parts set the `role`s explicitly.
- Where a record has a detail (orders, tickets), clicking anywhere on its row opens it; the first cell keeps a real button for keyboard and screen reader users, and the open row is `selected`. Where it has none, rows are not clickable and carry icon buttons.
- One record opens in `DialogContent placement="side"`, so the list stays readable; its edit form stays in that panel. Creating a record uses the default centred dialog. Rename and other rare settings live under Settings, not above the data.
- Desktop density: toolbar, table and row actions use the default button size (32 px, 40 px below `md`); `size="lg"` stays for forms in dialogs and for auth screens.
- Status is a coloured dot with its name: `Badge appearance="dot"`, or `"ring"` for something not started. The text always says the status; colour is never the only cue. `appearance="soft"` (the default pill) is for roles and short labels.
