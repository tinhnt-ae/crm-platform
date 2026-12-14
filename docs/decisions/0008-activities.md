# 0008: Activities

Status: accepted. Builds on [0002](0002-workspaces.md), [0003](0003-workspace-members.md), [0004](0004-contacts.md), [0005](0005-leads.md) and [0007](0007-deals.md). Tickets as a link target, a per-record timeline on customer, lead and deal screens, reminders and calendar sync are not part of this task.

## Decisions

- **Types**: TASK, CALL, MEETING, NOTE. The type can change on update, except that a completed activity cannot become a note.
- **Fields**: title (required, 200), optional notes (at most 5,000 characters), optional due time (an instant, shown in the viewer's time zone), optional links to a customer, contact, lead and deal, optional assignee. A note has no due time and cannot be completed; a due time sent with a note is a 400.
- **Completion**: only `POST /activities/{id}/complete` and `/reopen` change it. Completing sets `completedAt`; repeating it keeps the first time; reopening clears it. A PUT never changes completion. Both calls on a note return 400.
- **Overdue**: a response carries `overdue` when the activity is open and its due time is before now (server clock).
- **Who may do what**: every member reads; Owner, Admin, Sales and Support write; Viewer does not. Check order: non-member 404, role 403, input 400, then lookups.
- **References**: the customer must exist in the workspace and not be archived (`404 customer_not_found`); the contact must be active and, when a customer is also given, belong to it (`404 contact_not_found`); lead and deal must exist in the workspace (`404 lead_not_found`, `404 deal_not_found`); the assignee must be a member (`404 assignee_not_found`). On update, links are re-checked only when one of them changed and the assignee only when it changed, so activities stay editable after a customer is archived or an assignee leaves.
- **`relatedName`**: the name of the first link present, in the order contact, customer, lead, deal title. Read with one query per link type, not a join.
- **Archive**: soft delete (`archived_at`), idempotent, invisible everywhere; no restore.
- **List**: paged (1-100, default 20). Filters `type`, `status` (OPEN or COMPLETED), `assigneeId`, `unassigned=true` (not with `assigneeId`), `customerId`, `contactId`, `leadId`, `dealId`, `search` (title, at most 100 chars, `%` and `_` literal). Open activities sort by due time (none last), newest first, id; `status=COMPLETED` sorts by newest completion. `counts` per type ignore the type filter.
- **UI**: one Activities page per workspace (`/workspaces/{id}/activities`, sidebar group Service). A tab per type with the open count; open activities grouped Overdue, Today, Upcoming and No due date (grouping in the viewer's time zone); the ten latest completed ones below. Logging and editing happen in a dialog; the form keeps the contact, lead and deal links it does not edit.
- **No plan limit** for activities. Audit logging is not part of this task.

## Known limitations

- The page shows at most 100 open activities per type and 10 completed ones; there is no paging control yet.
- The form links an activity to a customer only; contact, lead and deal links are set through the API and kept on edit.
- Overdue is computed from the server clock, grouping Today and Upcoming from the browser clock, so they can disagree around midnight.
