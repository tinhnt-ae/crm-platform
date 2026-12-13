# Components (atomic design)

| Layer        | Contains                                                               | Rules                                                                                    |
| ------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `atoms/`     | Smallest UI pieces: shadcn/ui primitives (button, input, label, card). | No domain knowledge, no data fetching. `shadcn add` writes here (see `components.json`). |
| `molecules/` | A few atoms working together (e.g. `FormField`, `AuthForm`).           | Stateless or local UI state only.                                                        |
| `organisms/` | Larger sections (header, sidebar, data table, customer form).          | May receive data as props and call callbacks; no direct fetching in shared components.   |
| `templates/` | Page layouts that place organisms (e.g. `AppShell`).                   | Layout only.                                                                             |

Pages live in `src/app/` and only compose templates and organisms. Dependencies point downward only:
pages -> templates -> organisms -> molecules -> atoms. Authorization is enforced by the backend; the UI never acts as the permission check.

A component may compose others from its own layer (e.g. `AuthForm` uses `FormField`), as long as there are no cycles.
