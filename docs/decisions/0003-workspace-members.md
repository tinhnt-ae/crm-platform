# 0003: Workspace members and role changes

Status: accepted (backend). Builds on [0002](0002-workspaces.md).

## Decisions

- **Join by direct add.** An Owner or Admin adds an already registered user by email. There are no invitation tokens and no email delivery. The email is trimmed and lowercased like at registration.
- **Who may do what** (`MemberPolicy`, pure and unit-tested):

  | Caller                 | May assign, change and remove | Own row                               |
  | ---------------------- | ----------------------------- | ------------------------------------- |
  | Owner                  | every role, including Owner   | change (not the last Owner) and leave |
  | Admin                  | Sales, Support, Viewer only   | leave only                            |
  | Sales, Support, Viewer | nobody                        | leave only                            |

  An Admin cannot touch an Admin or an Owner and cannot grant either role.

- **Permissions are computed by the backend** and returned per row (`canChangeRole`, `canRemove`, `assignableRoles`), so the UI mirrors rules it does not own. The server still enforces every action.
- **Last Owner.** The only Owner cannot leave, be demoted or be removed: `409 last_owner`. It is reported when the action is attempted, not by hiding controls.
- **Serialization.** Every membership change and every rename first takes `SELECT ... FOR UPDATE` on the workspace row, then reads the caller's role, then writes, in one transaction. Two Owners leaving or demoting each other at once therefore cannot leave zero Owners (one request gets 409, or 403 once it has been demoted). The same lock closes CR-01 from ADR 0002: a demoted Admin cannot rename after the demotion commits.
- **Check order** is non-member 404, then role 403, then input 400, then lookups. A non-manager never learns whether a user or member exists. An unknown role value is read as absent and rejected at the input step, after the role check. The one exception is a body that is not valid JSON: Spring must parse it before it can route the request, so that case is a 400 before authorization (it reveals nothing about any workspace).
- **Unknown and disabled accounts look the same** (`404 user_not_found`, identical body), so a manager cannot probe account state.
- **Boundary.** The workspace domain reads users through a `UserDirectory` port; the adapter in `workspace/infrastructure` uses the auth module's `UserStore` port, not its repository. The domain imports no auth code.
- **No schema change.** `workspace_members` from V3 already has the unique pair and the role check.

## Known limitations

- Email enumeration: a member who may add (Owner, Admin) can learn whether an email is registered from 201/409 versus 404. This is inherent to adding by email without an invitation.
- An outsider who knows a workspace id briefly waits on its row lock before getting the 404. Rate limiting is out of scope.
- No audit log of membership changes.
- The rename-lock test (TC-13) is deterministic: one transaction holds the workspace lock and demotes the Admin while the Admin's rename arrives, and the rename must be refused. Removing the lock from rename fails it. It waits a fixed 400 ms, so a rename that starts later than that would pass without exercising the wait, but it cannot fail spuriously. The two last-Owner race tests start both requests behind a barrier; removing the lock fails them.
- A user's own removal does not end their session; their next request gets 404.
