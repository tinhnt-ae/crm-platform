import createClient, { type Middleware } from "openapi-fetch";

import type { paths } from "./schema";
import { tokenStore } from "./token-store";

/** Typed backend client. Regenerate `schema.d.ts` with `pnpm generate:api` (backend must be running). */
export const api = createClient<paths>({
  baseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080",
});

const isAuthPath = (url: string) =>
  new URL(url).pathname.startsWith("/api/auth/");

let refreshing: Promise<boolean> | null = null;

/** Runs `task` while holding a cross-tab lock, so two tabs never present the same refresh token. */
async function withTabLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return task();
  return navigator.locks.request("crm.refresh", task) as Promise<T>;
}

/**
 * Rotates the refresh token once even when several requests (or tabs) fail at the same time.
 * `staleAccess` is the access token the failed request used; if storage already holds a different
 * one, another caller rotated it and there is nothing left to do.
 */
function refreshTokens(staleAccess: string | undefined): Promise<boolean> {
  refreshing ??= withTabLock(async () => {
    const tokens = tokenStore.get();
    if (!tokens) return false;
    if (staleAccess && tokens.accessToken !== staleAccess) return true;
    const result = await api
      .POST("/api/auth/refresh", {
        body: { refreshToken: tokens.refreshToken },
      })
      .catch(() => undefined);
    const data = result?.data;
    if (!data) {
      // Only a 401 (expired or revoked refresh token) ends the session. Network errors, 429 and 5xx keep it so a retry can work.
      // Skip it when another tab already rotated the tokens while this request was in flight.
      if (
        result?.response.status === 401 &&
        tokenStore.get()?.refreshToken === tokens.refreshToken
      ) {
        tokenStore.clear();
      }
      return false;
    }
    // A logout or another tab's refresh may have happened while the request was in flight.
    const now = tokenStore.get();
    if (!now) return false; // logged out: do not restore the session
    if (now.refreshToken !== tokens.refreshToken) return true; // another tab rotated; keep its tokens
    tokenStore.set({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    return true;
  }).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

const authMiddleware: Middleware = {
  onRequest({ request }) {
    const tokens = tokenStore.get();
    if (tokens && !isAuthPath(request.url)) {
      request.headers.set("Authorization", `Bearer ${tokens.accessToken}`);
    }
    return request;
  },
  async onResponse({ request, response }) {
    // Expired access token: refresh once and replay safe (body-less) GET requests.
    if (
      response.status !== 401 ||
      request.method !== "GET" ||
      isAuthPath(request.url) ||
      !tokenStore.get() ||
      !(await refreshTokens(
        request.headers.get("Authorization")?.replace(/^Bearer /, ""),
      ))
    ) {
      return response;
    }
    // Another request may have cleared the tokens in the meantime.
    const tokens = tokenStore.get();
    if (!tokens) return response;
    const retry = request.clone();
    retry.headers.set("Authorization", `Bearer ${tokens.accessToken}`);
    return fetch(retry);
  },
};

api.use(authMiddleware);
