import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  archiveCustomer,
  canWriteCustomers,
  createCustomer,
  customerErrorMessage,
  listCustomers,
  updateCustomer,
} from "@/lib/api/customers";

beforeEach(() => vi.clearAllMocks());

describe("customers api module", () => {
  it("sends the workspace id, status and paging the backend expects", async () => {
    client.GET.mockResolvedValue({ data: {}, response: { status: 200 } });
    await listCustomers("w1", "ARCHIVED", 2);
    expect(client.GET).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/customers",
      {
        params: {
          path: { workspaceId: "w1" },
          query: { status: "ARCHIVED", page: 2, size: 20 },
        },
      },
    );
  });

  it("creates, updates and archives through the generated client", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 201 } });
    client.PUT.mockResolvedValue({ data: {}, response: { status: 200 } });
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    await createCustomer("w1", { name: "A" });
    await updateCustomer("w1", "c1", { name: "B" });
    expect(await archiveCustomer("w1", "c1")).toMatchObject({ ok: true });
    expect(client.POST).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/customers",
      { params: { path: { workspaceId: "w1" } }, body: { name: "A" } },
    );
    expect(client.PUT).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/customers/{customerId}",
      {
        params: { path: { workspaceId: "w1", customerId: "c1" } },
        body: { name: "B" },
      },
    );
  });

  it("TC-11 keeps the error code and turns a network failure into status 0", async () => {
    client.POST.mockResolvedValue({
      error: { error: "customer_limit_reached", message: "limit" },
      response: { status: 409 },
    });
    const limit = await createCustomer("w1", { name: "A" });
    expect(limit).toMatchObject({ ok: false, status: 409 });
    if (!limit.ok)
      expect(customerErrorMessage(limit)).toMatch(/reached its customer limit/);

    client.GET.mockRejectedValue(new TypeError("fetch failed"));
    expect(await listCustomers("w1", "ACTIVE", 0)).toMatchObject({
      ok: false,
      status: 0,
    });
  });

  it("only Viewer is read-only", () => {
    expect(canWriteCustomers("VIEWER")).toBe(false);
    for (const role of ["OWNER", "ADMIN", "SALES", "SUPPORT"] as const)
      expect(canWriteCustomers(role)).toBe(true);
  });
});
