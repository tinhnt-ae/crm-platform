# 0005: Leads

Status: accepted. Builds on [0002](0002-workspaces.md) and [0003](0003-workspace-members.md); mirrors contacts ([0004](0004-contacts.md)). Conversion of a lead into a customer is a separate task and is not part of this one.

## Decisions

- **Fields**: name (required), email, phone, company, notes, `source` (required: WEBSITE, REFERRAL, TRADE_SHOW, EMAIL_CAMPAIGN, OTHER), `status` (NEW, CONTACTED, QUALIFIED, LOST; defaults to NEW) and an optional owner. Email is lowercased and not unique. Any status may move to any other, including reopening a LOST lead.
- **Who may do what**: every member reads; Owner, Admin, Sales and Support write; Viewer does not. Check order: non-member 404, role 403, input 400, then lookups. An unknown enum value or malformed id in the body is rejected while the body is parsed, so it gives 400 even before the role check (same as contacts).
- **Owner** is a user id that must be a member of the same workspace when it is set, otherwise `404 owner_not_found`. Any member, including a Viewer, may own a lead. A PUT that keeps the current owner is not re-checked, so a lead whose owner left stays editable. The stale id is kept; the response carries `ownerEmail` from the user directory and the UI treats a non-member owner as unassigned. `leads.owner_id` references `users` with `ON DELETE SET NULL`.
- **Archive** is a soft delete in a separate `archived_at` column (the four statuses leave no room for one). DELETE is idempotent. Archived leads are invisible: get, update, list and counts treat them as absent. There is no restore.
- **List**: paged (size 1-100, default 20), sorted by name then id. Filters: `status`, `source`, `ownerId`, `unassigned=true` (not combinable with `ownerId`, 400) and `search` (case-insensitive substring over name, company, email and phone; at most 100 characters; `%` and `_` are literal). Filters combine with AND.
- **Counts** for the status tabs come back in the list response (`counts.new|contacted|qualified|lost|all`). They follow the search, source and owner filters and ignore the status filter, so the tabs stay stable while the user switches between them.
- **No plan limit**: Free and Pro quotas count members and customers only. Leads have no foreign key to customers; conversion will add that link.

## Known limitations

- The owner filter and form load the workspace's member list (one request), which is fine at the sizes the plans allow.
- Search is a `LIKE` scan within one workspace. There is no trigram index; add one if workspaces get large.
