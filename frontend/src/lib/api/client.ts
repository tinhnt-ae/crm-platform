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

/** Rotates the refresh token once even when several requests fail at the same time. */
function refreshTokens(): Promise<boolean> {
  refreshing ??= (async () => {
    const tokens = tokenStore.get();
    if (!tokens) return false;
    const result = await api
      .POST("/api/auth/refresh", {
        body: { refreshToken: tokens.refreshToken },
      })
      .catch(() => undefined);
    const data = result?.data;
    if (!data) {
      // Only a 401 means the refresh token is invalid. Network errors, 429 and 5xx keep the session so a retry can work.
      if (result?.response.status === 401) tokenStore.clear();
      return false;
    }
    tokenStore.set({
      accessToken: data.accessToken,
      refreshToken: data.refreshToken,
    });
    return true;
  })().finally(() => {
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
      !(await refreshTokens())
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
