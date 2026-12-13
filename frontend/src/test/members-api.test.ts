import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PATCH: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  addMember,
  changeMemberRole,
  listMembers,
  memberErrorMessage,
  removeMember,
  rolesYouCanAdd,
} from "@/lib/api/members";
import { WORKSPACES_CHANGED } from "@/lib/api/workspace-events";

beforeEach(() => vi.clearAllMocks());

const failure = (status: number, code?: string, message = "server text") => ({
  ok: false as const,
  status,
  code,
  message,
});

describe("members api module", () => {
  it("TC-19 keeps the backend error code and message on a failure", async () => {
    client.POST.mockResolvedValue({
      error: {
        error: "already_member",
        message: "That user is already a member",
      },
      response: { status: 409 },
    });
    expect(await addMember("w1", "a@b.co", "VIEWER")).toEqual({
      ok: false,
      status: 409,
      code: "already_member",
      message: "That user is already a member",
    });
  });

  it("a 204 with no body is a success", async () => {
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    expect(await removeMember("w1", "u1")).toMatchObject({ ok: true });
  });

  it("turns a network failure into status 0", async () => {
    client.GET.mockRejectedValue(new TypeError("fetch failed"));
    expect(await listMembers("w1")).toMatchObject({ ok: false, status: 0 });
  });

  it("sends the path ids and body the backend expects", async () => {
    client.PATCH.mockResolvedValue({ data: {}, response: { status: 200 } });
    await changeMemberRole("w1", "u1", "ADMIN");
    expect(client.PATCH).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/members/{userId}",
      {
        params: { path: { workspaceId: "w1", userId: "u1" } },
        body: { role: "ADMIN" },
      },
    );
  });

  it("tells the switcher after a change or removal, not after a failure", async () => {
    const heard = vi.fn();
    window.addEventListener(WORKSPACES_CHANGED, heard);
    client.PATCH.mockResolvedValue({ data: {}, response: { status: 200 } });
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    await changeMemberRole("w1", "u1", "SALES");
    await removeMember("w1", "u1");
    expect(heard).toHaveBeenCalledTimes(2);
    client.DELETE.mockResolvedValue({
      error: { error: "last_owner", message: "x" },
      response: { status: 409 },
    });
    await removeMember("w1", "u1");
    expect(heard).toHaveBeenCalledTimes(2);
    window.removeEventListener(WORKSPACES_CHANGED, heard);
  });

  it("maps each backend code to a plain message", () => {
    expect(memberErrorMessage(failure(404, "user_not_found"))).toMatch(
      /No account/,
    );
    expect(memberErrorMessage(failure(409, "already_member"))).toMatch(
      /already a member/,
    );
    expect(memberErrorMessage(failure(409, "last_owner"))).toMatch(
      /at least one Owner/,
    );
    expect(memberErrorMessage(failure(403, "forbidden"))).toMatch(
      /doesn't allow/,
    );
    expect(memberErrorMessage(failure(404, "not_found"))).toMatch(
      /no longer exists/,
    );
    expect(
      memberErrorMessage(
        failure(400, "validation_failed", "email is not valid"),
      ),
    ).toBe("email is not valid");
  });

  it("offers add roles only to Owner and Admin, never above the caller", () => {
    expect(rolesYouCanAdd("OWNER")).toHaveLength(5);
    expect(rolesYouCanAdd("ADMIN")).toEqual(["SALES", "SUPPORT", "VIEWER"]);
    for (const role of ["SALES", "SUPPORT", "VIEWER"] as const)
      expect(rolesYouCanAdd(role)).toEqual([]);
  });
});
