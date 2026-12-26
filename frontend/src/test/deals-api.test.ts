import { beforeEach, describe, expect, it, vi } from "vitest";

const client = vi.hoisted(() => ({
  GET: vi.fn(),
  POST: vi.fn(),
  PUT: vi.fn(),
  DELETE: vi.fn(),
}));
vi.mock("@/lib/api/client", () => ({ api: client }));

import {
  archiveDeal,
  canWriteDeals,
  changeDealStage,
  createDeal,
  dealErrorMessage,
  formatCloseDate,
  formatMoney,
  formatMoneyShort,
  getBoard,
  moveInBoard,
  UNASSIGNED,
  updateDeal,
  type Deal,
  type DealBoard,
} from "@/lib/api/deals";

beforeEach(() => vi.clearAllMocks());

const deal = (id: string, stage: Deal["stage"], amount: number): Deal => ({
  id,
  workspaceId: "w1",
  title: id,
  customerId: "c1",
  stage,
  amount,
  closingSoon: true,
  createdAt: "2026-12-14T00:00:00Z",
  updatedAt: "2026-12-14T00:00:00Z",
});

const board = (): DealBoard => ({
  openCount: 2,
  openAmount: 300,
  wonThisMonthAmount: 0,
  columns: [
    {
      stage: "PROSPECTING",
      count: 2,
      total: 300,
      deals: [deal("a", "PROSPECTING", 100), deal("b", "PROSPECTING", 200)],
    },
    { stage: "QUALIFIED", count: 0, total: 0, deals: [] },
  ],
});

describe("deals api module", () => {
  it("TC-03 asks for the board of one owner, or the unassigned ones", async () => {
    client.GET.mockResolvedValue({ data: {}, response: { status: 200 } });
    await getBoard("w1", "u1");
    await getBoard("w1", UNASSIGNED);
    await getBoard("w1", "");
    const queries = client.GET.mock.calls.map((c) => c[1].params.query);
    expect(client.GET.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/deals/board",
    );
    expect(queries).toEqual([
      { ownerId: "u1", unassigned: undefined },
      { ownerId: undefined, unassigned: true },
      { ownerId: undefined, unassigned: undefined },
    ]);
  });

  it("TC-02 posts the stage to the stage endpoint", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 200 } });
    await changeDealStage("w1", "d1", "WON");
    expect(client.POST).toHaveBeenCalledWith(
      "/api/workspaces/{workspaceId}/deals/{dealId}/stage",
      {
        params: { path: { workspaceId: "w1", dealId: "d1" } },
        body: { stage: "WON" },
      },
    );
  });

  it("creates, updates and archives through the matching endpoints", async () => {
    client.POST.mockResolvedValue({ data: {}, response: { status: 201 } });
    client.PUT.mockResolvedValue({ data: {}, response: { status: 200 } });
    client.DELETE.mockResolvedValue({ response: { status: 204 } });
    const body = { title: "T", customerId: "c1" };
    await createDeal("w1", body);
    await updateDeal("w1", "d1", body);
    expect(await archiveDeal("w1", "d1")).toEqual({
      ok: true,
      data: undefined,
    });
    expect(client.POST.mock.calls[0][0]).toBe(
      "/api/workspaces/{workspaceId}/deals",
    );
    expect(client.PUT.mock.calls[0][1].body).toEqual(body);
  });

  it("TC-17 shows write controls to every role but Viewer", () => {
    expect(canWriteDeals("VIEWER")).toBe(false);
    for (const role of ["OWNER", "ADMIN", "SALES", "SUPPORT"] as const)
      expect(canWriteDeals(role)).toBe(true);
  });

  it("formats money and close dates without a time-zone shift", () => {
    expect(formatMoney(4200)).toBe("$4,200");
    expect(formatMoney(4200.5)).toBe("$4,200.50");
    expect(formatMoney(null)).toBe("$0");
  });

  it("shortens only large amounts, and never rounds them up", () => {
    expect(formatMoneyShort(null)).toBe("$0");
    expect(formatMoneyShort(999_999.99)).toBe("$999,999.99");
    expect(formatMoneyShort(1_000_000)).toBe("$1M");
    expect(formatMoneyShort(1_250_000)).toBe("$1.25M");
    expect(formatMoneyShort(999_999_999.99)).toBe("$999.99M");
    expect(formatMoneyShort(1_999_999_999.98)).toBe("$1.99B");
    expect(formatCloseDate("2027-01-05")).toBe("Jan 05");
    expect(formatCloseDate("2026-12-31")).toBe("Dec 31");
  });

  it("TC-02 moves a card between columns and keeps counts and totals in step", () => {
    const moved = moveInBoard(board(), "b", "QUALIFIED");
    expect(moved.columns[0]).toMatchObject({ count: 1, total: 100 });
    expect(moved.columns[1]).toMatchObject({ count: 1, total: 200 });
    expect(moved.columns[1].deals[0]).toMatchObject({
      id: "b",
      stage: "QUALIFIED",
      closingSoon: false,
    });
    expect(moveInBoard(board(), "b", "PROSPECTING")).toEqual(board());
    expect(moveInBoard(board(), "missing", "QUALIFIED")).toEqual(board());
  });

  it("maps backend error codes to plain messages", () => {
    const fail = (status: number, code?: string) => ({
      ok: false as const,
      status,
      code,
      message: "server text",
    });
    expect(dealErrorMessage(fail(409, "customer_archived"))).toMatch(
      /archived/,
    );
    expect(dealErrorMessage(fail(404, "contact_not_found"))).toMatch(/contact/);
    expect(dealErrorMessage(fail(404, "owner_not_found"))).toMatch(/owner/);
    expect(dealErrorMessage(fail(403))).toBe("Your role doesn't allow that.");
    expect(dealErrorMessage(fail(404))).toMatch(/no longer exists/);
    expect(dealErrorMessage(fail(500))).toBe("server text");
  });
});
