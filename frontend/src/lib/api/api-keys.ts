import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";

export type ApiKey = components["schemas"]["ApiKeyResponse"];
export type CreatedApiKey = components["schemas"]["CreatedApiKeyResponse"];
export type ApiKeyRole = ApiKey["role"];

/** The roles a key may hold. Mirrors `API_KEY_ROLES` in the backend, which enforces it. */
export const API_KEY_ROLES: ApiKeyRole[] = ["SALES", "SUPPORT", "VIEWER"];

export const API_KEY_NAME_MAX = 100;

/** UX hint only, not authorization: whether to show the API keys section. The backend answers 403. */
export const canManageApiKeys = (role: ApiKeyRole) =>
  role === "OWNER" || role === "ADMIN";

export const listApiKeys = (workspaceId: string) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/api-keys", {
        params: { path: { workspaceId } },
      }),
    "Could not load the API keys",
  );

export const createApiKey = (
  workspaceId: string,
  name: string,
  role: ApiKeyRole,
) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/api-keys", {
        params: { path: { workspaceId } },
        body: { name, role },
      }),
    "Could not create the API key",
  );

export const revokeApiKey = (workspaceId: string, keyId: string) =>
  call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/api-keys/{keyId}", {
        params: { path: { workspaceId, keyId } },
      }),
    "Could not revoke the API key",
  );

/** Plain-language message for a failed API keys call. */
export function apiKeyErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  if (result.status === 403) return "Only Owners and Admins manage API keys.";
  if (result.status === 404) return "That key or workspace no longer exists.";
  return result.message;
}
