import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  apiKeyErrorMessage,
  canManageApiKeys,
  createApiKey,
  listApiKeys,
  revokeApiKey,
} from "@/lib/api/api-keys";

beforeEach(() => vi.clearAllMocks());

describe("api keys api module", () => {
  it("calls the workspace api-keys endpoints", async () => {
    client.GET.mockResolvedValue({ data: [], response: { status: 200 } });
    client.POST.mockResolvedValue({
      data: { id: "k" },
      response: { status: 201 },
    });
    client.DELETE.mockResolvedValue({ response: { status: 204 } });

    expect(await listApiKeys("w1")).toEqual({ ok: true, data: [] });
    expect(client.GET).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/api-keys",
      { params: { path: { workspaceId: "w1" } } },
    );
    await createApiKey("w1", "Studio", "SALES");
    expect(client.POST).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/api-keys",
      {
        params: { path: { workspaceId: "w1" } },
        body: { name: "Studio", role: "SALES" },
      },
    );
    expect((await revokeApiKey("w1", "k")).ok).toBe(true);
    expect(client.DELETE).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/api-keys/{keyId}",
      { params: { path: { workspaceId: "w1", keyId: "k" } } },
    );
  });

  it("only Owner and Admin see the section", () => {
    expect(canManageApiKeys("OWNER")).toBe(true);
    expect(canManageApiKeys("ADMIN")).toBe(true);
    expect(canManageApiKeys("SALES")).toBe(false);
    expect(canManageApiKeys("SUPPORT")).toBe(false);
    expect(canManageApiKeys("VIEWER")).toBe(false);
  });

  it("maps failures to plain messages", () => {
    expect(apiKeyErrorMessage({ ok: false, status: 403, message: "x" })).toBe(
      "Only Owners and Admins manage API keys.",
    );
    expect(
      apiKeyErrorMessage({ ok: false, status: 500, message: "boom" }),
    ).toBe("boom");
  });
});
