# 0007: Deals

Status: accepted. Builds on [0002](0002-workspaces.md), [0003](0003-workspace-members.md), [0004](0004-contacts.md) and [0005](0005-leads.md). Opening a deal from lead conversion, audit logging and a stage-history timeline in the UI are not part of this task.

## Decisions

- **Fields**: title (required, 200), customer (required), optional contact (of that customer), originating lead and owner, optional `amount` (`NUMERIC(12,2)`, 0 to 999,999,999.99, one implicit currency shown as USD), optional expected close date. Create always starts in PROSPECTING; a `stage` in a create or update body is ignored.
- **Stages**: PROSPECTING, QUALIFIED, PROPOSAL, NEGOTIATION, WON, LOST. Any stage may move to any other, including reopening. Only `POST /deals/{id}/stage` changes the stage. WON sets `wonAt`, LOST sets `lostAt`, leaving either clears it. A move to the current stage returns 200 and records nothing.
- **History**: every real change appends a `deal_stage_history` row (from, to, actor, time) in the same transaction. `GET /deals/{id}/stage-history` returns them oldest first. A new deal has no rows.
- **Who may do what**: every member reads; Owner, Admin, Sales and Support write; Viewer does not. Check order: non-member 404, role 403, input 400, then lookups.
- **References**: customer must exist in the workspace (`404 customer_not_found`) and not be archived (`409 customer_archived`); the contact must be active and belong to the same customer (`404 contact_not_found`); the lead must be active in the workspace (`404 lead_not_found`); the owner must be a member (`404 owner_not_found`). On update only references that changed are re-checked, so a deal whose customer was archived later, or whose owner left, stays editable. Archiving a customer leaves its deals alone.
- **Archive**: soft delete (`archived_at`), idempotent, invisible everywhere; no restore.
- **List**: paged (1-100, default 20), sorted by expected close date (none last), title, id. Filters `stage`, `ownerId`, `unassigned=true` (not with `ownerId`), `customerId`, `search` (title, at most 100 chars, `%` and `_` literal). `counts` per stage ignore the stage filter. LOST deals appear only here.
- **Board**: `GET /deals/board` returns the five columns (Prospecting to Won) with the full count and total and at most 50 cards (close date, title). `ownerId` / `unassigned` narrow the columns only. `openCount`, `openAmount` (stages Prospecting to Negotiation) and `wonThisMonthAmount` (`wonAt` in the current UTC month) are workspace-wide. LOST deals are not on the board.
- **Closing soon**: an open deal whose expected close date is from today to today + 7 days inclusive. Overdue deals are not flagged. Computed per response from the server clock (UTC).
- **No plan limit** for deals.

## Known limitations

- Names of the customer and contact are read with two extra queries per response, not a join.
- Moving a deal by drag-and-drop is last-write-wins; there is no optimistic locking.
- Amounts have no currency field.
