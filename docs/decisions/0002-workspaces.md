# 0002 — Workspaces: per-request membership, no JWT claims

Status: accepted (2026-12-13)

## Context

Every CRM module is workspace-scoped and roles (Owner, Admin, Sales, Support, Viewer) are enforced server-side. Authentication
(0001) issues a token with only the user id. We need workspace creation, membership and a check later modules can reuse.

## Decision

- **Tables** (`V3__workspaces.sql`): `workspaces(id, name, created_at)` and `workspace_members(id, workspace_id, user_id, role, created_at)`
  with `UNIQUE (workspace_id, user_id)` and a CHECK constraint on the five role names. The role is stored as text.
- **No workspace or role claims in the JWT.** The workspace is addressed by id in the path (`/api/workspaces/{id}`), and membership and role are read
  from the database on every request. A role change or removal therefore applies on the next request, not after the 15-minute token lifetime.
  Cost: one indexed query per workspace request.
- **One entry point for authorization**: `workspace.domain.WorkspaceAccess.require(workspaceId, userId, minimum)`. Later modules call it before
  touching workspace data. It returns the caller's view (including role) or fails.
- **404 vs 403**: an unknown workspace and a non-member produce the same 404 (no existence leak). 403 is returned only to a member whose role is
  below the minimum. A malformed id is 400 in the project error shape (checked after authentication).
- **Role order**: Owner > Admin > Sales = Support > Viewer. Sales and Support are peers. Only rename uses a minimum so far (Admin: Owner and Admin).
- **Names**: trimmed, 1-100 characters, duplicates allowed. Validation happens after authorization, so outsiders learn nothing from a 400.
- **Concurrency**: renames are last-write-wins; there is no version column.
- Creating a workspace and its Owner membership happen in one transaction.

## Known limitations / follow-ups

- A user can create any number of workspaces; plan limits arrive with billing (M3).
- No invitations, role changes, member removal or workspace deletion yet. Until member removal exists, the last-Owner invariant is not enforced
  (nothing can remove an Owner yet); add it with role changes.
- A token for a user that was deleted still passes the JWT check; creating a workspace for such a user fails on the foreign key and returns a generic 500.
- Persistence errors map to a generic 500 (`internal_error`) with the cause logged server-side.
- Rename checks the caller's role and then updates in separate transactions, and the update has no membership predicate. A role revoked in that
  window could still rename once. Not reachable until role changes or member removal exist; run the check and the update in one transaction then
  (code review CR-01).
