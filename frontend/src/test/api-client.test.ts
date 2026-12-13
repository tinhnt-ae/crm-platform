import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

const tokens = { accessToken: "old-access", refreshToken: "old-refresh" };

/** Loads a fresh client bound to a stubbed fetch, with tokens already stored. */
async function setup(fetchMock: ReturnType<typeof vi.fn>) {
  vi.resetModules();
  vi.stubGlobal("fetch", fetchMock);
  const { api } = await import("@/lib/api/client");
  const { tokenStore } = await import("@/lib/api/token-store");
  tokenStore.set(tokens);
  return { api, tokenStore };
}

describe("api client token refresh", () => {
  beforeEach(() => vi.unstubAllGlobals());
  afterEach(() => vi.unstubAllGlobals());

  it("refreshes once on 401 and replays the GET with the new token", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(401, { error: "unauthorized" }))
      .mockResolvedValueOnce(
        json(200, {
          accessToken: "new-access",
          refreshToken: "new-refresh",
          accessTokenExpiresAt: "2026-01-01T00:00:00Z",
          tokenType: "Bearer",
        }),
      )
      .mockResolvedValueOnce(json(200, { id: "1", email: "a@b.co" }));
    const { api, tokenStore } = await setup(fetchMock);

    const { data } = await api.GET("/api/me");

    expect(data?.email).toBe("a@b.co");
    expect(tokenStore.get()).toEqual({
      accessToken: "new-access",
      refreshToken: "new-refresh",
    });
    const replay = fetchMock.mock.calls[2][0] as Request;
    expect(replay.headers.get("Authorization")).toBe("Bearer new-access");
  });

  it("clears the session when the refresh token is rejected (401)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(401, { error: "unauthorized" }))
      .mockResolvedValueOnce(json(401, { error: "invalid_token" }));
    const { api, tokenStore } = await setup(fetchMock);

    const { response } = await api.GET("/api/me");

    expect(response.status).toBe(401);
    expect(tokenStore.get()).toBeNull();
  });

  it("keeps the session when the refresh call fails with a network error", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(401, { error: "unauthorized" }))
      .mockRejectedValueOnce(new TypeError("network"));
    const { api, tokenStore } = await setup(fetchMock);

    const { response } = await api.GET("/api/me");

    expect(response.status).toBe(401);
    expect(tokenStore.get()).toEqual(tokens);
  });

  it("keeps the session when the refresh call is rate limited (429)", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json(401, { error: "unauthorized" }))
      .mockResolvedValueOnce(json(429, { error: "too_many_attempts" }));
    const { api, tokenStore } = await setup(fetchMock);

    await api.GET("/api/me");

    expect(tokenStore.get()).toEqual(tokens);
  });
});
