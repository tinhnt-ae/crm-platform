# 0009: Support tickets

Status: accepted. Builds on [0002](0002-workspaces.md), [0003](0003-workspace-members.md), [0004](0004-contacts.md) and [0007](0007-deals.md). Activities on tickets, audit records, internal notes, attachments, SLA timers and notifications are not part of this task.

## Decisions

- **Fields**: subject (required, 200), optional description (10,000), customer (required, active), optional contact (active, of that customer), optional assignee (any workspace member, Viewers included), status, priority.
- **Status**: OPEN, IN_PROGRESS, WAITING, RESOLVED, CLOSED; new tickets start OPEN. Only `POST /tickets/{id}/status` changes it (a PUT or create ignores a status). RESOLVED sets `resolvedAt` and clears `closedAt`; CLOSED sets `closedAt` and keeps `resolvedAt`; any open status clears both. Moving to the current status changes nothing.
- **Priority**: LOW, MEDIUM, HIGH, URGENT; defaults to MEDIUM.
- **Messages**: append-only (`POST` and `GET /tickets/{id}/messages`, oldest first). There is no edit or delete route, and the columns are not updatable. The body is required, at most 5,000 characters, and the author is the caller. A closed ticket refuses messages with `409 ticket_closed`; reopening is a status change. A message bumps the ticket's `updatedAt`. All readers see all messages: there are no internal notes.
- **Who may do what**: every member reads; Owner, Admin, Sales and Support write; Viewer does not. Check order: non-member 404, role 403, input 400, then lookups.
- **References**: re-checked on update only when they changed, as for deals, so tickets stay editable after a customer is archived or an assignee leaves.
- **Archive**: soft delete, idempotent, invisible everywhere. Archive, status change and message post lock the ticket row, so an archived ticket never gains a message.
- **List**: paged (1-100, default 20), most recently updated first. Filters `status`, `priority`, `assigneeId`, `unassigned=true` (not with `assigneeId`), `customerId`, `search` (subject, at most 100 chars, `%` and `_` literal). `counts` per status ignore the status filter.
