import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import { notifyWorkspacesChanged } from "./workspace-events";

export type Workspace = components["schemas"]["WorkspaceResponse"];
export type Role = Workspace["role"];

export type WorkspaceResult<T> = ApiResult<T>;

export const listWorkspaces = () =>
  call(() => api.GET("/api/workspaces"), "Could not load workspaces");

export const getWorkspace = (id: string) =>
  call(
    () => api.GET("/api/workspaces/{id}", { params: { path: { id } } }),
    "Could not load the workspace",
  );

export const createWorkspace = (name: string) =>
  call(
    () => api.POST("/api/workspaces", { body: { name } }),
    "Could not create the workspace",
  );

export const renameWorkspace = async (id: string, name: string) => {
  const result = await call(
    () =>
      api.PATCH("/api/workspaces/{id}", {
        params: { path: { id } },
        body: { name },
      }),
    "Could not rename the workspace",
  );
  if (result.ok) notifyWorkspacesChanged();
  return result;
};

/**
 * UX hint only: the backend decides who may rename and answers 403 otherwise.
 * Keep in sync with `WorkspaceService.rename` (Owner and Admin).
 */
export const canRename = (role: Role) => role === "OWNER" || role === "ADMIN";
