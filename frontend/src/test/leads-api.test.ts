import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  archiveLead,
  canConvertLead,
  canWriteLeads,
  convertLead,
  createLead,
  leadErrorMessage,
  listLeads,
  UNASSIGNED,
  updateLead,
} from "@/lib/api/leads";

beforeEach(() => vi.clearAllMocks());

const query = () => client.GET.mock.calls[0][1].params.query;

describe("leads api module", () => {
  it("sends the filters and paging the backend expects", async () => {
    client.GET.mockResolvedValue({ data: {}, response: { status: 200 } });
    await listLeads(
      "w1",
      { status: "NEW", source: "REFERRAL", owner: "u1", search: "  acme " },
      2,
    );
    expect(client.GET.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/leads",
    );
    expect(query()).toEqual({
      status: "NEW",
      source: "REFERRAL",
      ownerId: "u1",
      unassigned: undefined,
      search: "acme",
      page: 2,
      size: 20,
    });
  });

  it("maps the unassigned owner choice to the unassigned flag", async () => {
    client.GET.mockResolvedValue({ data: {}, response: { status: 200 } });
    await listLeads("w1", { owner: UNASSIGNED, search: "" }, 0);
    expect(query()).toMatchObject({
      ownerId: undefined,
      unassigned: true,
      search: undefined,
    });
  });

  it("creates, updates and archives through the generated client", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 201 } });
    client.PUT.mockResolvedValue({ data: {}, response: { status: 200 } });
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    await createLead("w1", { name: "A", source: "WEBSITE" });
    await updateLead("w1", "l1", { name: "B", source: "OTHER" });
    expect(await archiveLead("w1", "l1")).toMatchObject({ ok: true });
    expect(client.POST).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/leads",
      {
        params: { path: { workspaceId: "w1" } },
        body: { name: "A", source: "WEBSITE" },
      },
    );
    expect(client.PUT.mock.calls[0][1].params.path).toEqual({
      workspaceId: "w1",
      leadId: "l1",
    });
    expect(client.DELETE.mock.calls[0][1].params.path).toEqual({
      workspaceId: "w1",
      leadId: "l1",
    });
  });

  it("lets every role but Viewer write", () => {
    expect(canWriteLeads("VIEWER")).toBe(false);
    for (const role of ["OWNER", "ADMIN", "SALES", "SUPPORT"] as const)
      expect(canWriteLeads(role)).toBe(true);
  });

  it("explains failures in plain language", () => {
    const fail = (status: number, code?: string) => ({
      ok: false as const,
      status,
      code,
      message: "raw",
    });
    expect(leadErrorMessage(fail(404, "owner_not_found"))).toMatch(/owner/i);
    expect(leadErrorMessage(fail(403))).toBe("Your role doesn't allow that.");
    expect(leadErrorMessage(fail(404))).toMatch(/no longer exists/);
    expect(leadErrorMessage(fail(500))).toBe("raw");
  });

  it("TC-31 converts a lead, with or without an existing customer", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 200 } });
    await convertLead("w1", "l1");
    await convertLead("w1", "l1", "c1");
    expect(client.POST.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/leads/{leadId}/convert",
    );
    expect(client.POST.mock.calls[0][1].body).toEqual({
      customerId: undefined,
    });
    expect(client.POST.mock.calls[1][1].body).toEqual({ customerId: "c1" });
  });

  it("TC-31 only open leads can convert", () => {
    const base = { id: "l1" } as Parameters<typeof canConvertLead>[0];
    expect(canConvertLead({ ...base, status: "QUALIFIED" })).toBe(true);
    expect(canConvertLead({ ...base, status: "LOST" })).toBe(false);
    expect(canConvertLead({ ...base, status: "CONVERTED" })).toBe(false);
  });

  it("TC-31 explains the conversion errors in plain language", () => {
    const fail = (code: string) =>
      leadErrorMessage({ ok: false, status: 409, code, message: "raw" });
    expect(fail("lead_lost")).toMatch(/reopen/i);
    expect(fail("lead_already_converted")).toMatch(/already/i);
    expect(fail("customer_limit_reached")).toMatch(/limit/i);
    expect(fail("customer_archived")).toMatch(/archived/i);
  });
});
