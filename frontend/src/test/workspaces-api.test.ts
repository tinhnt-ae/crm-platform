import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PATCH: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  canRename,
  createWorkspace,
  getWorkspace,
  listWorkspaces,
  renameWorkspace,
} from "@/lib/api/workspaces";
import { WORKSPACES_CHANGED } from "@/lib/api/workspace-events";
import { validateWorkspaceName } from "@/lib/validation";

beforeEach(() => vi.clearAllMocks());

describe("workspaces api module", () => {
  it("returns data on success", async () => {
    client.GET.mockResolvedValue({ data: [], response: { status: 200 } });
    expect(await listWorkspaces()).toEqual({ ok: true, data: [] });
  });

  it("returns the server message and status on an error response", async () => {
    client.PATCH.mockResolvedValue({
      error: {
        error: "forbidden",
        message: "Your role does not allow this action",
      },
      response: { status: 403 },
    });
    expect(await renameWorkspace("w1", "X")).toEqual({
      ok: false,
      status: 403,
      code: "forbidden",
      message: "Your role does not allow this action",
    });
  });

  it("falls back to a generic message when the error has none", async () => {
    client.GET.mockResolvedValue({
      error: undefined,
      response: { status: 500 },
    });
    expect(await getWorkspace("w1")).toEqual({
      ok: false,
      status: 500,
      message: "Could not load the workspace",
    });
  });

  it("turns a network failure into status 0", async () => {
    client.POST.mockRejectedValue(new TypeError("fetch failed"));
    const result = await createWorkspace("X");
    expect(result).toMatchObject({ ok: false, status: 0 });
  });

  it("sends the id in the path and the name in the body", async () => {
    client.PATCH.mockResolvedValue({ data: {}, response: { status: 200 } });
    await renameWorkspace("w1", "New");
    expect(client.PATCH).toHaveBeenCalledWith("/api/workspaces/{id}", {
      params: { path: { id: "w1" } },
      body: { name: "New" },
    });
  });

  it("announces a successful rename but not a failed one", async () => {
    const heard = vi.fn();
    window.addEventListener(WORKSPACES_CHANGED, heard);
    client.PATCH.mockResolvedValueOnce({
      error: { message: "no" },
      response: { status: 403 },
    });
    await renameWorkspace("w1", "X");
    expect(heard).not.toHaveBeenCalled();
    client.PATCH.mockResolvedValueOnce({ data: {}, response: { status: 200 } });
    await renameWorkspace("w1", "X");
    expect(heard).toHaveBeenCalledTimes(1);
    window.removeEventListener(WORKSPACES_CHANGED, heard);
  });

  it("canRename is true for Owner and Admin only", () => {
    expect(canRename("OWNER")).toBe(true);
    expect(canRename("ADMIN")).toBe(true);
    expect(canRename("VIEWER")).toBe(false);
  });
});

describe("validateWorkspaceName (TC-08 boundaries)", () => {
  it("accepts 1 and 100 characters, also with surrounding spaces", () => {
    expect(validateWorkspaceName("a")).toBeUndefined();
    expect(validateWorkspaceName("x".repeat(100))).toBeUndefined();
    expect(validateWorkspaceName(` ${"y".repeat(100)} `)).toBeUndefined();
  });

  it("rejects blank and 101 characters", () => {
    expect(validateWorkspaceName("")).toBeDefined();
    expect(validateWorkspaceName("   ")).toBeDefined();
    expect(validateWorkspaceName("z".repeat(101))).toBeDefined();
  });
});
