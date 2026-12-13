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

describe("token persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.unstubAllGlobals();
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, "locks");
  });

  it("survives a reload (module reset) and clears only on clear()", async () => {
    window.localStorage.clear();
    vi.resetModules();
    const first = (await import("@/lib/api/token-store")).tokenStore;
    first.set(tokens);
    vi.resetModules();
    const second = (await import("@/lib/api/token-store")).tokenStore;
    expect(second.get()).toEqual(tokens);
    second.clear();
    expect(second.get()).toBeNull();
  });

  it("keeps the session when another tab already rotated the tokens", async () => {
    window.localStorage.clear();
    const fetchMock = vi.fn();
    const { api, tokenStore } = await setup(fetchMock);
    // Simulate another tab storing fresh tokens after this request was signed.
    fetchMock.mockReset();
    fetchMock.mockImplementationOnce(async () => {
      tokenStore.set({
        accessToken: "tab2-access",
        refreshToken: "tab2-refresh",
      });
      return json(401, { error: "unauthorized" });
    });
    fetchMock.mockResolvedValueOnce(json(200, { id: "1", email: "a@b.co" }));

    const { data } = await api.GET("/api/me");

    expect(data?.email).toBe("a@b.co");
    expect(fetchMock).toHaveBeenCalledTimes(2); // no refresh call
    expect(tokenStore.get()?.refreshToken).toBe("tab2-refresh");
  });

  it("keeps the tokens in memory when storage rejects the write", async () => {
    vi.resetModules();
    const { tokenStore } = await import("@/lib/api/token-store");
    const spy = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });
    tokenStore.set(tokens);
    expect(tokenStore.get()).toEqual(tokens);
    spy.mockRestore();
    tokenStore.set(tokens); // a later write succeeds and storage is trusted again
    window.localStorage.removeItem("crm.session");
    expect(tokenStore.get()).toBeNull();
  });

  it("treats corrupt or wrong-shaped stored data as no session", async () => {
    vi.resetModules();
    const { tokenStore } = await import("@/lib/api/token-store");
    window.localStorage.setItem("crm.session", "{not json");
    expect(tokenStore.get()).toBeNull();
    window.localStorage.setItem("crm.session", '{"accessToken":1}');
    expect(tokenStore.get()).toBeNull();
  });

  it("sees a logout done in another tab (key removed)", async () => {
    vi.resetModules();
    const { tokenStore } = await import("@/lib/api/token-store");
    tokenStore.set(tokens);
    window.localStorage.removeItem("crm.session");
    expect(tokenStore.get()).toBeNull();
  });

  it("does not restore the session when the user logs out during a refresh", async () => {
    const fetchMock = vi.fn();
    const { api, tokenStore } = await setup(fetchMock);
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(json(401, { error: "unauthorized" }))
      .mockImplementationOnce(async () => {
        tokenStore.clear(); // logout while the refresh request is in flight
        return json(200, {
          accessToken: "late-access",
          refreshToken: "late-refresh",
          accessTokenExpiresAt: "2026-01-01T00:00:00Z",
          tokenType: "Bearer",
        });
      });

    const { response } = await api.GET("/api/me");

    expect(response.status).toBe(401);
    expect(tokenStore.get()).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(2); // no replay
  });

  it("does not clear tokens another tab rotated while a refresh was rejected", async () => {
    const fetchMock = vi.fn();
    const { api, tokenStore } = await setup(fetchMock);
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(json(401, { error: "unauthorized" }))
      .mockImplementationOnce(async () => {
        tokenStore.set({
          accessToken: "tab2-access",
          refreshToken: "tab2-refresh",
        });
        return json(401, { error: "invalid_token" });
      });

    await api.GET("/api/me");

    expect(tokenStore.get()?.refreshToken).toBe("tab2-refresh");
  });

  it("takes the cross-tab lock around the refresh when Web Locks exist", async () => {
    const request = vi.fn((_name: string, task: () => Promise<unknown>) =>
      task(),
    );
    Object.defineProperty(navigator, "locks", {
      value: { request },
      configurable: true,
    });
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
    const { api } = await setup(fetchMock);

    await api.GET("/api/me");

    expect(request).toHaveBeenCalledTimes(1);
    expect(request.mock.calls[0][0]).toBe("crm.refresh");
  });
});
