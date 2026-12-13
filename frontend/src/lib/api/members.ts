import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import { notifyWorkspacesChanged } from "./workspace-events";

export type Member = components["schemas"]["MemberResponse"];
export type MemberRole = Member["role"];

export const ROLES: MemberRole[] = [
  "OWNER",
  "ADMIN",
  "SALES",
  "SUPPORT",
  "VIEWER",
];

export const roleLabel = (role: MemberRole) =>
  role.charAt(0) + role.slice(1).toLowerCase();

export const listMembers = (workspaceId: string) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/members", {
        params: { path: { workspaceId } },
      }),
    "Could not load the members",
  );

export const addMember = async (
  workspaceId: string,
  email: string,
  role: MemberRole,
) => {
  const result = await call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/members", {
        params: { path: { workspaceId } },
        body: { email, role },
      }),
    "Could not add the member",
  );
  if (result.ok) notifyWorkspacesChanged();
  return result;
};

export const changeMemberRole = async (
  workspaceId: string,
  userId: string,
  role: MemberRole,
) => {
  const result = await call(
    () =>
      api.PATCH("/api/workspaces/{workspaceId}/members/{userId}", {
        params: { path: { workspaceId, userId } },
        body: { role },
      }),
    "Could not change the role",
  );
  if (result.ok) notifyWorkspacesChanged();
  return result;
};

export const removeMember = async (workspaceId: string, userId: string) => {
  const result = await call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/members/{userId}", {
        params: { path: { workspaceId, userId } },
      }),
    "Could not remove the member",
  );
  if (result.ok) notifyWorkspacesChanged();
  return result;
};

/**
 * UX hint only, not authorization: whether to show the add form and which roles to offer. The
 * per-row permissions come from the backend; the add rule is not part of the list response, so this
 * mirrors `MemberPolicy.assignable`. The backend answers 403 for anything else.
 */
export const rolesYouCanAdd = (role: MemberRole): MemberRole[] =>
  role === "OWNER"
    ? ROLES
    : role === "ADMIN"
      ? ["SALES", "SUPPORT", "VIEWER"]
      : [];

/** Plain-language message for a failed members call, by backend error code. */
export function memberErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  switch (result.code) {
    case "user_not_found":
      return "No account uses that email. Ask them to register first.";
    case "already_member":
      return "That person is already a member of this workspace.";
    case "last_owner":
      return "A workspace needs at least one Owner. Make someone else an Owner first.";
  }
  if (result.status === 403) return "Your role doesn't allow that.";
  if (result.status === 404)
    return "That member or workspace no longer exists.";
  return result.message;
}
