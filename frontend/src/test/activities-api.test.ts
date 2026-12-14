import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  activityErrorMessage,
  archiveActivity,
  canWriteActivities,
  createActivity,
  formatDue,
  groupOpen,
  joinDueAt,
  listActivities,
  setActivityCompleted,
  splitDueAt,
  UNASSIGNED,
  updateActivity,
  type Activity,
} from "@/lib/api/activities";

beforeEach(() => vi.clearAllMocks());

const activity = (id: string, extra: Partial<Activity> = {}): Activity => ({
  id,
  workspaceId: "w1",
  type: "TASK",
  title: id,
  completed: false,
  overdue: false,
  createdAt: "2026-12-14T00:00:00Z",
  updatedAt: "2026-12-14T00:00:00Z",
  ...extra,
});

describe("activities api module", () => {
  it("TC-01 lists one type and status, for one assignee or the unassigned", async () => {
    client.GET.mockResolvedValue({ data: {}, response: { status: 200 } });
    const base = { type: "CALL", status: "OPEN", size: 100 } as const;
    await listActivities("w1", { ...base, assignee: "u1" });
    await listActivities("w1", { ...base, assignee: UNASSIGNED });
    await listActivities("w1", { ...base, assignee: "" });
    expect(client.GET.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/activities",
    );
    expect(client.GET.mock.calls.map((c) => c[1].params.query)).toEqual([
      { type: "CALL", status: "OPEN", assigneeId: "u1", size: 100 },
      { type: "CALL", status: "OPEN", unassigned: true, size: 100 },
      { type: "CALL", status: "OPEN", size: 100 },
    ]);
  });

  it("TC-02 completes and reopens through their own endpoints", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 200 } });
    await setActivityCompleted("w1", "a1", true);
    await setActivityCompleted("w1", "a1", false);
    expect(client.POST.mock.calls.map((c) => c[0])).toEqual([
      "/api/workspaces/{workspaceId}/activities/{activityId}/complete",
      "/api/workspaces/{workspaceId}/activities/{activityId}/reopen",
    ]);
  });

  it("creates, updates and archives through the matching endpoints", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 201 } });
    client.PUT.mockResolvedValue({ data: {}, response: { status: 200 } });
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    const body = { type: "NOTE", title: "T" } as const;
    await createActivity("w1", body);
    await updateActivity("w1", "a1", body);
    expect(await archiveActivity("w1", "a1")).toEqual({
      ok: true,
      data: undefined,
    });
    expect(client.POST.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/activities",
    );
    expect(client.PUT.mock.calls[0][1].body).toEqual(body);
  });

  it("TC-03 groups open activities into overdue, today, upcoming and undated", () => {
    const now = new Date(2026, 11, 14, 12, 0);
    const at = (d: Date) => d.toISOString();
    const groups = groupOpen(
      [
        activity("late", {
          dueAt: at(new Date(2026, 11, 11, 9)),
          overdue: true,
        }),
        activity("today", { dueAt: at(new Date(2026, 11, 14, 15)) }),
        activity("soon", { dueAt: at(new Date(2026, 11, 18, 9)) }),
        activity("none"),
      ],
      now,
    );
    expect(groups.overdue.map((a) => a.id)).toEqual(["late"]);
    expect(groups.today.map((a) => a.id)).toEqual(["today"]);
    expect(groups.upcoming.map((a) => a.id)).toEqual(["soon"]);
    expect(groups.undated.map((a) => a.id)).toEqual(["none"]);
  });

  it("TC-04 joins and splits a local due date and time", () => {
    expect(joinDueAt("", "10:00")).toBeNull();
    const iso = joinDueAt("2026-12-18", "15:30")!;
    expect(splitDueAt(iso)).toEqual({ date: "2026-12-18", time: "15:30" });
    expect(splitDueAt(joinDueAt("2026-12-18", "")!).time).toBe("09:00");
    expect(splitDueAt(null)).toEqual({ date: "", time: "" });
  });

  it("formats due times relative to today", () => {
    const now = new Date(2026, 11, 14, 12, 0);
    expect(formatDue(new Date(2026, 11, 14, 15, 0).toISOString(), now)).toBe(
      "3:00 PM",
    );
    expect(formatDue(new Date(2026, 11, 15, 9, 0).toISOString(), now)).toBe(
      "Tomorrow",
    );
    expect(formatDue(new Date(2026, 11, 18, 9, 0).toISOString(), now)).toBe(
      "Fri, Dec 18",
    );
    expect(formatDue(new Date(2026, 11, 11, 9, 0).toISOString(), now)).toBe(
      "Dec 11",
    );
  });

  it("hints write access for every role but Viewer", () => {
    expect(canWriteActivities("SUPPORT")).toBe(true);
    expect(canWriteActivities("VIEWER")).toBe(false);
  });

  it("maps backend error codes to plain messages", () => {
    const fail = (status: number, code?: string) => ({
      ok: false as const,
      status,
      code,
      message: "server text",
    });
    expect(activityErrorMessage(fail(404, "assignee_not_found"))).toMatch(
      /no longer a member/,
    );
    expect(activityErrorMessage(fail(403))).toMatch(/role/);
    expect(activityErrorMessage(fail(500))).toBe("server text");
  });
});
