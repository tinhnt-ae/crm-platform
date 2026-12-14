import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  archiveOrder,
  canWriteOrders,
  changeOrderStatus,
  createOrder,
  getOrderSummary,
  listOrders,
  NEXT_STATUSES,
  orderErrorMessage,
  updateOrder,
} from "@/lib/api/orders";

beforeEach(() => vi.clearAllMocks());

const ok = { data: {}, response: { status: 200 } };

describe("orders api module", () => {
  it("sends the filters and paging the backend expects", async () => {
    client.GET.mockResolvedValue(ok);
    await listOrders(
      "w1",
      { status: "PAID", customerId: "c1", search: "  1002 " },
      2,
    );
    expect(client.GET.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/orders",
    );
    expect(client.GET.mock.calls[0][1].params.query).toEqual({
      status: "PAID",
      customerId: "c1",
      search: "1002",
      page: 2,
      size: 20,
    });
  });

  it("leaves empty filters out", async () => {
    client.GET.mockResolvedValue(ok);
    await listOrders("w1", { customerId: "", search: "  " }, 0);
    expect(client.GET.mock.calls[0][1].params.query).toMatchObject({
      status: undefined,
      customerId: undefined,
      search: undefined,
    });
  });

  it("calls the summary, create, update, status and archive routes", async () => {
    client.GET.mockResolvedValue(ok);
    client.POST.mockResolvedValue(ok);
    client.PUT.mockResolvedValue(ok);
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    await getOrderSummary("w1");
    await createOrder("w1", { customerId: "c1", items: [] });
    await updateOrder("w1", "o1", { customerId: "c1", items: [] });
    await changeOrderStatus("w1", "o1", "PAID");
    await archiveOrder("w1", "o1");
    expect(client.GET.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/orders/summary",
    );
    expect(client.POST.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/orders",
    );
    expect(client.PUT.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/orders/{orderId}",
    );
    expect(client.POST.mock.calls[1][0]).toBe(
      "/api/workspaces/{workspaceId}/orders/{orderId}/status",
    );
    expect(client.POST.mock.calls[1][1].body).toEqual({ status: "PAID" });
    expect(client.DELETE.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/orders/{orderId}",
    );
  });

  it("offers write controls to Owner, Admin and Sales only", () => {
    expect(
      (["OWNER", "ADMIN", "SALES", "SUPPORT", "VIEWER"] as const).map(
        canWriteOrders,
      ),
    ).toEqual([true, true, true, false, false]);
  });

  it("follows the backend lifecycle", () => {
    expect(NEXT_STATUSES).toEqual({
      DRAFT: ["PAID", "CANCELLED"],
      PAID: ["FULFILLED", "CANCELLED"],
      FULFILLED: [],
      CANCELLED: [],
    });
  });

  it("explains backend error codes in plain language", () => {
    const fail = (status: number, code?: string) => ({
      ok: false as const,
      status,
      code,
      message: "server text",
    });
    expect(orderErrorMessage(fail(409, "deal_not_won"))).toMatch(/won deal/);
    expect(orderErrorMessage(fail(409, "order_exists_for_deal"))).toMatch(
      /already has an order/,
    );
    expect(orderErrorMessage(fail(409, "order_not_editable"))).toMatch(/draft/);
    expect(orderErrorMessage(fail(403))).toBe("Your role doesn't allow that.");
    expect(orderErrorMessage(fail(500))).toBe("server text");
  });
});
