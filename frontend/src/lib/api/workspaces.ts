import { api } from "./client";
import type { components } from "./schema";
import { notifyWorkspacesChanged } from "./workspace-events";

export type Workspace = components["schemas"]["WorkspaceResponse"];
export type Role = Workspace["role"];

export type WorkspaceResult<T> =
  { ok: true; data: T } | { ok: false; status: number; message: string };

const messageOf = (error: unknown, fallback: string) =>
  typeof error === "object" &&
  error !== null &&
  "message" in error &&
  typeof error.message === "string"
    ? error.message
    : fallback;

/** Network failures become status 0 so callers handle them like any other failed call. */
async function call<T>(
  request: () => Promise<{
    data?: T;
    error?: unknown;
    response: Response;
  }>,
  fallback: string,
): Promise<WorkspaceResult<T>> {
  try {
    const { data, error, response } = await request();
    if (data !== undefined) return { ok: true, data };
    return {
      ok: false,
      status: response.status,
      message: messageOf(error, fallback),
    };
  } catch {
    return {
      ok: false,
      status: 0,
      message: "Could not reach the server. Please try again.",
    };
  }
}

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
