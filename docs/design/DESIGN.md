# Design

Static mockups of the CRM screens live in this folder as HTML files at 1440 px. Open `index.html` in a browser. The mockups are the visual target: match their layout, spacing and content structure. This file holds the rules and the mapping to the codebase.

Tokens, colours, radii and motion come from `frontend/src/app/globals.css`. `styles.css` here mirrors them for the static pages.

## Layout rules

- Signed-in screens use `AppShell` with the left sidebar (15 rem) and a top bar holding the workspace switcher and Account. The sidebar groups: Overview, Sales (Leads, Customers, Deals, Orders), Service (Activities, Tickets), Workspace (Members, Billing, Audit log, Settings). Counts sit at the right of an item. Order of the groups is fixed.
- Content is left-aligned with 32 px padding, in a `max-w-6xl` area by default. The data pages (Leads, Customers, Contacts, Deals, Activities) pass `wide` to `AppShell` and use the full content width; other pages keep `max-w-6xl`. Never a stack of narrow centred cards.
- Every page starts with a page header: `h2` title, one line of subtitle, actions on the right (one primary button at most). Detail pages replace it with a breadcrumb back link, the record name with a status badge, and actions.
- A list is one `Card` with `gap-0 py-0`: toolbar row (title and hint on the left, search, filters and the primary action on the right), a `Table`, then a footer with the count and Previous / Next. Status tabs (`All 38`, `New 12`) sit above the card when a list has lifecycle states.
- Detail pages are two columns, `2fr 1fr`: activity or conversation on the left, details and related records on the right.
- Create and edit forms open in a `Dialog`. Converting a lead is a dialog too. Never inline forms above a list.
- Density on desktop: toolbar buttons, table actions and filters use the default 32 px size. `size="lg"` (44 px) is for forms inside dialogs and for auth screens.
- Empty state: centred icon badge, one sentence of what is missing and why it matters, one primary action and one secondary. Loading uses skeleton rows shaped like the table.
- Status and role are `Badge`s. Priority: Urgent is danger, High is warning. Lead and ticket status colours: brand for new or open, warning for in progress or pending, success for done, plain for closed or lost.
- Money is right-aligned with tabular numbers. Dates are `Nov 10, 2026` in tables and relative (`12 min ago`) in timelines.

## Components to add

Existing: `Button`, `Input`, `Select`, `Textarea`, `Card`, `Table`, `Dialog`, `Badge`, `Skeleton`, `TextLink`, `WorkspaceNav`.

Needed by the mockups:

- `Avatar` (initials, sizes sm, default, lg).
- `Tabs` (underline style, optional count) and `SegmentedControl` (already inline in the customers list; extract it).
- `Progress` (usage bars; warn tone when full).
- `Checkbox`.
- `Alert` (info and warning tones).
- `Timeline` item (icon, text, time) for activity and customer history.
- `KanbanColumn` and `DealCard` for the pipeline.
- `Badge` tones `warning` and `danger`, and a `--warning` token in `globals.css` (`oklch(0.55 0.13 70)`).

## Pages and their modules

| Mockup                        | Module                    | Priority | Notes                                                                                              |
| ----------------------------- | ------------------------- | -------- | -------------------------------------------------------------------------------------------------- |
| 02 Customers, 13 empty        | Customer management       | P0       | List exists. Add search, owner and open-deal columns.                                              |
| 03 Customer detail            | Customer management       | P0       | Tabs: Activity, Deals, Tickets, Orders. Composer logs notes, calls, meetings and tasks.            |
| 04 Leads, 12 convert dialog   | Lead management           | P0       | Conversion creates a customer and, optionally, a deal in the Qualified stage.                      |
| 05 Deals                      | Deal management           | P1       | Stages: Prospecting, Qualified, Proposal, Negotiation, Won. Moving a card changes the stage.       |
| 06 Activities                 | Activity management       | P1       | Groups: Overdue, Today, Upcoming, Completed. Tabs filter by kind.                                  |
| 07 Tickets, 08 ticket detail  | Support management        | P1       | Internal notes are visible to staff only. Priorities: Urgent, High, Normal, Low.                   |
| 09 Orders                     | Order management          | P1       | Statuses: Draft, Paid, Fulfilled, Cancelled.                                                       |
| 10 Billing                    | Subscription and billing  | P1       | Stripe test mode banner. Plan state comes from webhooks, never from the checkout redirect.         |
| 11 Audit log                  | Audit and integration     | P0/P1    | Second tab lists integration events, including duplicate Stripe webhooks that were skipped.        |
| 01 Dashboard                  | Reporting                 | P1       | Read-only summary built from the modules above. Build it last.                                     |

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
