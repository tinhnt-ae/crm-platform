# Design

Static mockups of the CRM screens live in this folder as HTML files at 1440 px. Open `index.html` in a browser. The mockups show the content and structure of each screen. Their look predates the current design: where a mockup and the layout rules below differ, the rules win, and the Orders screen (`frontend/src/components/organisms/orders/workspace-orders.tsx`) is the visual reference. This file holds the rules and the mapping to the codebase.

Tokens, colours, radii and motion come from `frontend/src/app/globals.css`. `styles.css` here still holds the older values for the static pages.

## Direction

Compact, with the data first. A tinted rail and one white sheet; no cards inside cards. Teal is for the main action, the selection and focus only. Motion is short and has a reason: where a panel comes from, what was selected, where a card went. It never makes anyone wait.

All screens follow it. Outside a workspace (Workspaces, Account, signed-out pages) there is no rail: a tinted page with one card, no glow or other decoration.

## Layout rules

- Signed-in workspace screens use `AppShell` with a left rail (15 rem): workspace switcher and role at the top, sections, Account at the bottom. There is no top bar on desktop; below 768 px the rail becomes one, with a Menu button. Each section has an icon before its name; the same icon marks the section's empty state. Its groups: Overview, Sales (Leads, Customers, Deals, Orders), Service (Activities, Tickets), Workspace (Members, Billing, Audit log, Settings). Counts sit at the right of an item. Order of the groups is fixed.
- Content is left-aligned with 24 px padding (16 px on mobile), in a `max-w-6xl` area by default. Workspace pages pass `wide` to `AppShell` and use the full content width. Never a stack of narrow centred cards.
- Every page starts with a page header: `h2` title, one line below it (key totals where there are any), actions on the right (one primary button at most). Detail pages replace it with a breadcrumb back link, the record name with a status badge, and actions.
- A list sits directly on the sheet: a row with underlined status tabs (`All 38`, `New 12`) on the left and search and filters on the right, a `Table` whose rows run edge to edge, then a footer with the count, and Previous / Next arrows when there is more than one page. On mobile a row is two lines. A row starts with the avatar of its person or customer; owners and assignees are avatars only.
- A record opens in a panel on the right, over the list. An order: main figure and status, contents, details, actions at the bottom. A ticket: status and details, the conversation, the reply box at the bottom. Editing it stays in the panel.
- The pipeline is five columns divided by lines, each with its name, count, total and a + button. A card has the title, customer or contact, amount and close date, plus "Closing soon" when that applies. On mobile the stages stack and a deal is a two-line row.
- Activities are grouped under tinted bands (Overdue, Today, Upcoming, No due date, Recently completed); an overdue date is red.
- Detail pages are two columns, `2fr 1fr`: activity or conversation on the left, details and related records on the right.
- Create forms open in a centred `Dialog`. Converting a lead is a dialog too. Never inline forms above a list.
- Density on desktop: toolbar buttons, table actions and filters use the default 32 px size. `size="lg"` (44 px) is for forms inside dialogs and for auth screens.
- Empty state: a small picture of a list with the icon of the page, a title and one short sentence, one primary action and one secondary. Loading uses skeleton rows shaped like the table.
- Status is a coloured dot with its name; role is a soft `Badge`. Order status: Draft is an empty ring, Paid is warning (still to be fulfilled), Fulfilled is success, Cancelled is grey. Priority: Urgent is a danger pill, High a warning pill, the rest plain text. Lead status: brand for new, warning for contacted, success for qualified and converted, grey for lost. Ticket status: brand for open, warning for in progress (an empty ring while it waits on the customer), success for resolved, grey for closed.
- Money is right-aligned with tabular numbers, in the last column. Dates are `Nov 10, 2026` in tables and relative (`12 min ago`) in timelines.

## Components to add

Existing: `Button`, `Input`, `Select`, `Textarea`, `Card`, `Table`, `Dialog`, `Badge`, `Skeleton`, `TextLink`, `WorkspaceNav`.

Needed by the mockups:

- `Tabs` for page sections. Status tabs exist: `SegmentedControl variant="underline"`.
- `Progress` (usage bars; warn tone when full).
- `Checkbox`.
- `Alert` (info and warning tones).
- `Timeline` item (icon, text, time) for activity and customer history.
- `KanbanColumn` and `DealCard` for the pipeline.
- `Badge` tones `warning` and `danger`, and a `--warning` token in `globals.css` (`oklch(0.55 0.13 70)`).

## Pages and their modules

| Mockup                       | Module                   | Priority | Notes                                                                                        |
| ---------------------------- | ------------------------ | -------- | -------------------------------------------------------------------------------------------- |
| 02 Customers, 13 empty       | Customer management      | P0       | List exists. Add search, owner and open-deal columns.                                        |
| 03 Customer detail           | Customer management      | P0       | Tabs: Activity, Deals, Tickets, Orders. Composer logs notes, calls, meetings and tasks.      |
| 04 Leads, 12 convert dialog  | Lead management          | P0       | Conversion creates a customer and, optionally, a deal in the Qualified stage.                |
| 05 Deals                     | Deal management          | P1       | Stages: Prospecting, Qualified, Proposal, Negotiation, Won. Moving a card changes the stage. |
| 06 Activities                | Activity management      | P1       | Groups: Overdue, Today, Upcoming, Completed. Tabs filter by kind.                            |
| 07 Tickets, 08 ticket detail | Support management       | P1       | Internal notes are visible to staff only. Priorities: Urgent, High, Normal, Low.             |
| 09 Orders                    | Order management         | P1       | Statuses: Draft, Paid, Fulfilled, Cancelled.                                                 |
| 10 Billing                   | Subscription and billing | P1       | Stripe test mode banner. Plan state comes from webhooks, never from the checkout redirect.   |
| 11 Audit log                 | Audit and integration    | P0/P1    | Second tab lists integration events, including duplicate Stripe webhooks that were skipped.  |
| 01 Dashboard                 | Reporting                | P1       | Read-only summary built from the modules above. Build it last.                               |

Members and Settings are built and follow the same patterns. They are not mocked again here.

## Suggested build order for the demo

1. Shell and sidebar with all items (disabled or hidden until each module exists), Customers detail, Leads and conversion.
2. Deals pipeline, Activities, then Tickets.
3. Billing with Stripe test mode and plan limits (the Free plan limits of 2 members and 100 customers show in the usage bars).
4. Orders, Audit log, Dashboard.

## Rules for agents

- Open the matching mockup before building a screen, and compare your screenshot with it before reporting.
- If a screen has no mockup, follow the layout rules above and say which pattern you copied.
- Roles are enforced by the backend. The mockups show the Owner view; hide controls a role cannot use as a convenience only.
- Data in the mockups is sample data. Do not hard-code it.
