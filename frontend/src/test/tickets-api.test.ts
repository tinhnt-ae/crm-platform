import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  addTicketMessage,
  archiveTicket,
  canWriteTickets,
  changeTicketStatus,
  createTicket,
  formatUpdated,
  listTicketMessages,
  listTickets,
  ticketErrorMessage,
  UNASSIGNED,
  updateTicket,
} from "@/lib/api/tickets";

beforeEach(() => vi.clearAllMocks());

const query = () => client.GET.mock.calls[0][1].params.query;
const ok = { data: {}, response: { status: 200 } };

describe("tickets api module", () => {
  it("TC-10 sends the filters and paging the backend expects", async () => {
    client.GET.mockResolvedValue(ok);
    await listTickets(
      "w1",
      {
        status: "OPEN",
        priority: "HIGH",
        assignee: "u1",
        customerId: "c1",
        search: "  login ",
      },
      2,
    );
    expect(client.GET.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/tickets",
    );
    expect(query()).toEqual({
      status: "OPEN",
      priority: "HIGH",
      assigneeId: "u1",
      unassigned: undefined,
      customerId: "c1",
      search: "login",
      page: 2,
      size: 20,
    });
  });

  it("TC-11 maps the unassigned choice to the unassigned flag and drops empty filters", async () => {
    client.GET.mockResolvedValue(ok);
    await listTickets(
      "w1",
      { assignee: UNASSIGNED, customerId: "", search: "" },
      0,
    );
    expect(query()).toMatchObject({
      assigneeId: undefined,
      unassigned: true,
      customerId: undefined,
      search: undefined,
    });
  });

  it("TC-01 creates, updates, changes status and archives through the generated client", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 201 } });
    client.PUT.mockResolvedValue(ok);
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    const input = { subject: "S", customerId: "c1" };
    expect((await createTicket("w1", input)).ok).toBe(true);
    expect(client.POST.mock.calls[0][1]).toMatchObject({
      params: { path: { workspaceId: "w1" } },
      body: input,
    });
    await updateTicket("w1", "t1", input);
    expect(client.PUT.mock.calls[0][1].params.path).toEqual({
      workspaceId: "w1",
      ticketId: "t1",
    });
    await changeTicketStatus("w1", "t1", "RESOLVED");
    expect(client.POST.mock.calls[1][0]).toBe(
      "/api/workspaces/{workspaceId}/tickets/{ticketId}/status",
    );
    expect(client.POST.mock.calls[1][1].body).toEqual({ status: "RESOLVED" });
    expect((await archiveTicket("w1", "t1")).ok).toBe(true);
  });

  it("TC-02 reads and appends messages", async () => {
    client.GET.mockResolvedValue({ data: [], response: { status: 200 } });
    client.POST.mockResolvedValue({ data: {}, response: { status: 201 } });
    await listTicketMessages("w1", "t1");
    expect(client.GET.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/tickets/{ticketId}/messages",
    );
    await addTicketMessage("w1", "t1", "hello");
    expect(client.POST.mock.calls[0][1].body).toEqual({ body: "hello" });
  });

  it("TC-16 turns a failed call into a result with the backend code", async () => {
    client.POST.mockResolvedValue({
      error: { error: "ticket_closed", message: "closed" },
      response: { status: 409 },
    });
    const result = await addTicketMessage("w1", "t1", "late");
    expect(result).toMatchObject({
      ok: false,
      status: 409,
      code: "ticket_closed",
    });
    if (!result.ok) {
      expect(ticketErrorMessage(result)).toMatch(/reopen/i);
    }
  });

  it("TC-16 turns a network failure into a status 0 result instead of throwing", async () => {
    client.POST.mockRejectedValue(new TypeError("Failed to fetch"));
    const result = await addTicketMessage("w1", "t1", "hello");
    expect(result).toMatchObject({ ok: false, status: 0 });
    if (!result.ok) {
      expect(ticketErrorMessage(result)).toMatch(/could not reach the server/i);
    }
  });

  it("TC-17 shows write controls to every role but Viewer", () => {
    expect(canWriteTickets("VIEWER")).toBe(false);
    for (const role of ["OWNER", "ADMIN", "SALES", "SUPPORT"] as const)
      expect(canWriteTickets(role)).toBe(true);
  });

  it("formats the update time relative to now, then as a date", () => {
    const now = Date.parse("2026-12-14T12:00:00Z");
    expect(formatUpdated("2026-12-14T11:48:00Z", now)).toBe("12 minutes ago");
    expect(formatUpdated("2026-12-13T12:00:00Z", now)).toBe("yesterday");
    expect(formatUpdated("2026-12-14T11:59:59Z", now)).toBe("just now");
    expect(formatUpdated("2026-11-01T00:00:00Z", now)).toBe("Nov 1, 2026");
  });
});
