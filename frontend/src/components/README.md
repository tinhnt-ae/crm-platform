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
- Animate only `transform` and `opacity`. Entrances and state changes take 150-250 ms with `--motion-out`; `animate-shake` (320 ms) and `animate-shimmer` (looping skeleton pulse) are the only exceptions. Use the shared utilities (`animate-fade-up`, `animate-fade-in`, `animate-shake`, `animate-shimmer`); don't add per-component durations. Animate one or two elements per view.
- The `prefers-reduced-motion` block in `globals.css` disables movement globally; don't rely on animation to convey state.
- Interactive targets are at least 44 px on forms and standalone buttons (`size="lg"`, `h-11` inputs) and at least 24 px for inline links (`TextLink`), with a visible focus ring.
- Forms: visible labels, validate on blur and submit (and re-validate on change once an error shows), keep entered values, errors are linked with `aria-describedby`, and the submit button is disabled only while the request is in flight (`loading`).
- `cn` does not merge conflicting Tailwind classes (it is not `tailwind-merge`). Put colour classes on the variant; never override a base class with a conflicting one (e.g. `border-transparent` vs `border-input`).
- Workflow and checklist for agents: the `implement-ui` skill (`.claude/skills/implement-ui/`).

## App pages and data views

- Signed-in workspace screens use `AppShell` with a `sidebar` (`WorkspaceNav`): a left sidebar on desktop, a scrollable strip under the top bar on narrow screens. Content is left-aligned and `max-w-6xl` by default; data pages (Leads, Customers, Contacts, Deals, Activities) pass `wide` to `AppShell` to use the full width. Never a stack of narrow centred cards.
- Each workspace section is its own route (`/workspaces/[id]/customers`, `/members`, `/settings`) and `WorkspaceDetail` renders the page header (name and role badge) plus one section.
- A list of records is a `Card` with `gap-0 py-0`: a toolbar row (`h3` title and count on the left, filter and one primary action on the right), then a `Table`, then pagination. Never a list of `divide-y` text rows.
- Create and edit forms open in a `Dialog`, not inline. Rename and other rare settings live under Settings, not above the data.
- Desktop density: toolbar, table and row actions use the default button size (32 px); `size="lg"` stays for forms in dialogs and for auth screens. Status and role use `Badge`.
