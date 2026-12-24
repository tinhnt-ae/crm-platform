import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceDeals } from "@/components/organisms/deals/workspace-deals";
import type { Deal, DealBoard } from "@/lib/api/deals";
import type { Role, Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const api = vi.hoisted(() => ({
  getBoard: vi.fn(),
  createDeal: vi.fn(),
  updateDeal: vi.fn(),
  changeDealStage: vi.fn(),
  archiveDeal: vi.fn(),
}));
vi.mock("@/lib/api/deals", async (original) => ({
  ...(await original<typeof import("@/lib/api/deals")>()),
  ...api,
}));
const contacts = vi.hoisted(() => ({
  listCustomerChoices: vi.fn(),
  listContacts: vi.fn(),
}));
vi.mock("@/lib/api/contacts", async (original) => ({
  ...(await original<typeof import("@/lib/api/contacts")>()),
  ...contacts,
}));
const members = vi.hoisted(() => ({ listMembers: vi.fn() }));
vi.mock("@/lib/api/members", async (original) => ({
  ...(await original<typeof import("@/lib/api/members")>()),
  ...members,
}));

const ok = <T,>(data: T) => ({ ok: true as const, data });
const fail = (status: number, code?: string, message = "server text") => ({
  ok: false as const,
  status,
  code,
  message,
});

const deal = (id: string, title: string, extra: Partial<Deal> = {}): Deal => ({
  id,
  workspaceId: "w1",
  title,
  customerId: "c1",
  customerName: "Larsson Home",
  contactName: "Emma Larsson",
  stage: "PROSPECTING",
  amount: 4200,
  expectedCloseDate: "2027-01-15",
  closingSoon: false,
  createdAt: "2026-12-14T00:00:00Z",
  updatedAt: "2026-12-14T00:00:00Z",
  ...extra,
});

const board = (deals: Deal[] = [deal("d1", "Larsson - Pilot")]): DealBoard => {
  const stages = [
    "PROSPECTING",
    "QUALIFIED",
    "PROPOSAL",
    "NEGOTIATION",
    "WON",
  ] as const;
  return {
    openCount: deals.length,
    openAmount: 184500,
    wonThisMonthAmount: 42300,
    columns: stages.map((stage) => {
      const own = deals.filter((d) => d.stage === stage);
      return {
        stage,
        count: own.length,
        total: own.reduce((sum, d) => sum + (d.amount ?? 0), 0),
        deals: own,
      };
    }),
  };
};

const workspace = (role: Role): Workspace => ({
  id: "w1",
  name: "Acme",
  role,
  createdAt: "2026-12-13T00:00:00Z",
});

const renderAs = async (role: Role, deals?: Deal[]) => {
  api.getBoard.mockResolvedValue(ok(board(deals)));
  render(<WorkspaceDeals workspace={workspace(role)} />);
  await screen.findByRole("region", { name: /^Prospecting/ });
};

beforeEach(() => {
  vi.clearAllMocks();
  members.listMembers.mockResolvedValue(
    ok([{ userId: "u1", email: "hana@acme.test", role: "OWNER" }]),
  );
  contacts.listCustomerChoices.mockResolvedValue(
    ok([{ id: "c1", name: "Larsson Home", archived: false }]),
  );
  contacts.listContacts.mockResolvedValue(
    ok({ items: [{ id: "k1", name: "Emma Larsson" }] }),
  );
  api.changeDealStage.mockResolvedValue(ok({}));
});

describe("WorkspaceDeals", () => {
  it("TC-13 shows a loading state, then the header totals and five stage columns", async () => {
    api.getBoard.mockResolvedValue(ok(board()));
    render(<WorkspaceDeals workspace={workspace("SALES")} />);
    expect(
      screen.getByRole("status", { name: "Loading deals" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Deals", level: 2 }),
    ).toBeInTheDocument();
    expect(
      (await screen.findByText("open in 1 deal")).parentElement,
    ).toHaveTextContent("$184,500");
    expect(screen.getByText("won this month").parentElement).toHaveTextContent(
      "$42,300",
    );
    for (const name of [
      "Prospecting",
      "Qualified",
      "Proposal",
      "Negotiation",
      "Won",
    ]) {
      expect(
        screen.getByRole("heading", { name, level: 3 }),
      ).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: "New deal" })).toBeEnabled();
    expect(screen.getByLabelText("Owner")).toHaveValue("");
  });

  it("TC-14 shows title, contact, amount, close date and the closing-soon mark on the card", async () => {
    await renderAs("SALES", [
      deal("d1", "Webb - Expansion", {
        stage: "NEGOTIATION",
        amount: 11200,
        closingSoon: true,
      }),
      deal("d2", "Nair - Setup", { stage: "WON", amount: 9800 }),
    ]);
    const negotiation = screen.getByRole("region", { name: /^Negotiation/ });
    expect(within(negotiation).getByText("Webb - Expansion")).toBeVisible();
    expect(within(negotiation).getByText("Emma Larsson")).toBeVisible();
    const webb = within(negotiation)
      .getByText("Webb - Expansion")
      .closest<HTMLElement>("[data-slot=deal-card]")!;
    expect(within(webb).getByText("$11,200")).toBeVisible();
    expect(within(negotiation).getByText("Closing soon")).toBeVisible();
    expect(within(negotiation).getByText("Jan 15")).toBeVisible();
    const won = screen.getByRole("region", { name: /^Won/ });
    expect(within(won).getByText("Nair - Setup")).toBeVisible();
  });

  it("TC-04 TC-17 hides every write control from a Viewer", async () => {
    await renderAs("VIEWER");
    expect(screen.queryByRole("button", { name: "New deal" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Add deal/ })).toBeNull();
    const card = screen
      .getByText("Larsson - Pilot")
      .closest("[data-slot=deal-card]")!;
    expect(card).not.toHaveAttribute("draggable");
    expect(card).not.toHaveAttribute("tabindex");
  });

  it("TC-02 TC-15 moves a card with the arrow keys and reads the board again", async () => {
    await renderAs("SALES");
    const card = screen
      .getByText("Larsson - Pilot")
      .closest<HTMLElement>("[data-slot=deal-card]")!;
    api.getBoard.mockResolvedValue(
      ok(board([deal("d1", "Larsson - Pilot", { stage: "QUALIFIED" })])),
    );
    fireEvent.keyDown(card, { key: "ArrowRight" });
    await waitFor(() =>
      expect(api.changeDealStage).toHaveBeenCalledWith("w1", "d1", "QUALIFIED"),
    );
    await waitFor(() => expect(api.getBoard).toHaveBeenCalledTimes(2));
    expect(
      within(screen.getByRole("region", { name: /^Qualified/ })).getByText(
        "Larsson - Pilot",
      ),
    ).toBeVisible();
  });

  it("TC-15 moves a card dropped on another column", async () => {
    await renderAs("SALES");
    const card = screen
      .getByText("Larsson - Pilot")
      .closest<HTMLElement>("[data-slot=deal-card]")!;
    const data = { setData: vi.fn(), effectAllowed: "" };
    fireEvent.dragStart(card, { dataTransfer: data });
    fireEvent.dragOver(screen.getByRole("region", { name: /^Proposal/ }));
    fireEvent.drop(screen.getByRole("region", { name: /^Proposal/ }));
    await waitFor(() =>
      expect(api.changeDealStage).toHaveBeenCalledWith("w1", "d1", "PROPOSAL"),
    );
  });

  it("TC-22 puts the card back and says why when the move is refused", async () => {
    await renderAs("SALES");
    api.changeDealStage.mockResolvedValue(fail(404));
    fireEvent.keyDown(
      screen.getByText("Larsson - Pilot").closest("[data-slot=deal-card]")!,
      { key: "ArrowRight" },
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That deal or workspace no longer exists.",
    );
    await waitFor(() => expect(api.getBoard).toHaveBeenCalledTimes(2));
    const prospecting = screen.getByRole("region", { name: /^Prospecting/ });
    expect(within(prospecting).getByText("Larsson - Pilot")).toBeVisible();
    expect(
      within(screen.getByRole("region", { name: /^Qualified/ })).queryByText(
        "Larsson - Pilot",
      ),
    ).toBeNull();
  });

  it("TC-22 puts a dropped card back when the server refuses the move", async () => {
    await renderAs("SALES");
    api.changeDealStage.mockResolvedValue(fail(500, undefined, "Boom"));
    const card = screen
      .getByText("Larsson - Pilot")
      .closest<HTMLElement>("[data-slot=deal-card]")!;
    fireEvent.dragStart(card, {
      dataTransfer: { setData: vi.fn(), effectAllowed: "" },
    });
    fireEvent.drop(screen.getByRole("region", { name: /^Won/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Boom");
    await waitFor(() => expect(api.getBoard).toHaveBeenCalledTimes(2));
    expect(
      within(screen.getByRole("region", { name: /^Prospecting/ })).getByText(
        "Larsson - Pilot",
      ),
    ).toBeVisible();
  });

  it("TC-14 shows each column's count and total, and Add deal in every column", async () => {
    await renderAs("SALES", [
      deal("d1", "A", { amount: 1000 }),
      deal("d2", "B", { amount: 2500, stage: "QUALIFIED" }),
      deal("d3", "C", { amount: 500, stage: "QUALIFIED" }),
    ]);
    const qualified = screen.getByRole("region", {
      name: "Qualified, 2 deals",
    });
    expect(within(qualified).getByText("$3,000")).toBeVisible();
    expect(within(qualified).getByText("2")).toBeVisible();
    expect(screen.getAllByRole("button", { name: /Add deal/ })).toHaveLength(5);
  });

  it("TC-03 reloads the board for the chosen owner", async () => {
    await renderAs("SALES");
    await waitFor(() =>
      expect(
        screen.getByRole("option", { name: "hana@acme.test" }),
      ).toBeInTheDocument(),
    );
    fireEvent.change(screen.getByLabelText("Owner"), {
      target: { value: "u1" },
    });
    await waitFor(() =>
      expect(api.getBoard).toHaveBeenLastCalledWith("w1", "u1"),
    );
  });

  it("TC-16 creates a deal from a column's Add deal in that stage", async () => {
    await renderAs("SALES");
    api.createDeal.mockResolvedValue(ok(deal("d9", "New one")));
    const proposal = screen.getByRole("region", { name: /^Proposal/ });
    fireEvent.click(within(proposal).getByRole("button", { name: /Add deal/ }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(
        within(dialog).getByRole("option", { name: "Larsson Home" }),
      ).toBeInTheDocument(),
    );
    fireEvent.change(within(dialog).getByLabelText("Title"), {
      target: { value: "  New one " },
    });
    fireEvent.change(within(dialog).getByLabelText("Customer"), {
      target: { value: "c1" },
    });
    await waitFor(() =>
      expect(
        within(dialog).getByRole("option", { name: "Emma Larsson" }),
      ).toBeInTheDocument(),
    );
    expect(contacts.listContacts).toHaveBeenCalledWith("w1", "ACTIVE", "c1", 0);
    expect(
      within(dialog).getByRole("option", { name: "hana@acme.test" }),
    ).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/^Amount/), {
      target: { value: "1250.50" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
    await waitFor(() =>
      expect(api.createDeal).toHaveBeenCalledWith("w1", {
        title: "  New one ",
        customerId: "c1",
        contactId: null,
        ownerId: null,
        leadId: null,
        amount: 1250.5,
        expectedCloseDate: null,
      }),
    );
    expect(api.changeDealStage).toHaveBeenCalledWith("w1", "d9", "PROPOSAL");
  });

  it("TC-16 validates the title, customer and amount and keeps the dialog open", async () => {
    await renderAs("SALES");
    fireEvent.click(screen.getByRole("button", { name: "New deal" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/^Amount/), {
      target: { value: "12.345" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
    expect(
      await within(dialog).findByText("Enter a deal title"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Choose a customer", { selector: "p" }),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/at most 2 decimals/)).toBeInTheDocument();
    expect(api.createDeal).not.toHaveBeenCalled();
  });

  it("TC-16 shows the backend's reason inside the dialog and keeps what was typed", async () => {
    await renderAs("SALES");
    api.createDeal.mockResolvedValue(fail(409, "customer_archived"));
    fireEvent.click(screen.getByRole("button", { name: "New deal" }));
    const dialog = await screen.findByRole("dialog");
    await waitFor(() =>
      expect(
        within(dialog).getByRole("option", { name: "Larsson Home" }),
      ).toBeInTheDocument(),
    );
    fireEvent.change(within(dialog).getByLabelText("Title"), {
      target: { value: "Keep me" },
    });
    fireEvent.change(within(dialog).getByLabelText("Customer"), {
      target: { value: "c1" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add deal" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "That customer is archived. Choose another one.",
    );
    expect(within(dialog).getByLabelText("Title")).toHaveValue("Keep me");
  });

  it("edits a deal on Enter, saving the stage through the stage endpoint", async () => {
    await renderAs("SALES");
    api.updateDeal.mockResolvedValue(ok(deal("d1", "Renamed")));
    fireEvent.keyDown(
      screen.getByText("Larsson - Pilot").closest("[data-slot=deal-card]")!,
      { key: "Enter" },
    );
    const dialog = await screen.findByRole("dialog", { name: /Edit/ });
    fireEvent.change(within(dialog).getByLabelText("Title"), {
      target: { value: "Renamed" },
    });
    fireEvent.change(within(dialog).getByLabelText("Stage"), {
      target: { value: "LOST" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save deal" }));
    await waitFor(() =>
      expect(api.updateDeal).toHaveBeenCalledWith(
        "w1",
        "d1",
        expect.objectContaining({ title: "Renamed", customerId: "c1" }),
      ),
    );
    expect(api.changeDealStage).toHaveBeenCalledWith("w1", "d1", "LOST");
  });

  it("offers an order from a won deal to writers only, linking its id and customer", async () => {
    const won = deal("d2", "Nair - Setup", { stage: "WON", customerId: "c1" });
    await renderAs("SALES", [won]);
    fireEvent.keyDown(
      screen.getByText("Nair - Setup").closest("[data-slot=deal-card]")!,
      { key: "Enter" },
    );
    const dialog = await screen.findByRole("dialog", { name: /Edit/ });
    expect(
      within(dialog).getByRole("link", { name: "Create an order from it" }),
    ).toHaveAttribute("href", "/workspaces/w1/orders?dealId=d2&customerId=c1");
  });

  it("does not offer an order to Support, who may edit deals but not write orders", async () => {
    const won = deal("d2", "Nair - Setup", { stage: "WON" });
    await renderAs("SUPPORT", [won]);
    fireEvent.keyDown(
      screen.getByText("Nair - Setup").closest("[data-slot=deal-card]")!,
      { key: "Enter" },
    );
    const dialog = await screen.findByRole("dialog", { name: /Edit/ });
    expect(
      within(dialog).queryByRole("link", { name: "Create an order from it" }),
    ).not.toBeInTheDocument();
  });

  it("marks the card of the deal that is open", async () => {
    await renderAs("SALES");
    const card = screen
      .getByText("Larsson - Pilot")
      .closest("[data-slot=deal-card]")!;
    fireEvent.click(card);
    const dialog = await screen.findByRole("dialog", { name: /Edit/ });
    expect(card).toHaveAttribute("data-selected", "true");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(card).not.toHaveAttribute("data-selected"));
  });

  it("does not offer an order from a deal that is not won", async () => {
    await renderAs("SALES");
    fireEvent.keyDown(
      screen.getByText("Larsson - Pilot").closest("[data-slot=deal-card]")!,
      { key: "Enter" },
    );
    const open = await screen.findByRole("dialog", { name: /Edit/ });
    expect(
      within(open).queryByRole("link", { name: "Create an order from it" }),
    ).not.toBeInTheDocument();
  });

  it("archives a deal only after a second, confirming press", async () => {
    await renderAs("SALES");
    api.archiveDeal.mockResolvedValue(ok(undefined));
    fireEvent.keyDown(
      screen.getByText("Larsson - Pilot").closest("[data-slot=deal-card]")!,
      { key: " " },
    );
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Archive deal" }),
    );
    expect(api.archiveDeal).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm archive" }),
    );
    await waitFor(() =>
      expect(api.archiveDeal).toHaveBeenCalledWith("w1", "d1"),
    );
  });

  it("TC-13 shows an empty state with one action when there are no deals", async () => {
    api.getBoard.mockResolvedValue(ok(board([])));
    render(<WorkspaceDeals workspace={workspace("SALES")} />);
    await screen.findByText(/No deals yet/);
    expect(screen.getByText(/No deals yet/)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "New deal" })).toHaveLength(2);
    expect(screen.queryByRole("region", { name: /^Prospecting/ })).toBeNull();
  });

  it("TC-23 shows an error with a retry, and sends a 401 to the login page", async () => {
    api.getBoard.mockResolvedValueOnce(fail(500, undefined, "Boom"));
    render(<WorkspaceDeals workspace={workspace("SALES")} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Boom");
    api.getBoard.mockResolvedValue(ok(board()));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("region", { name: /^Prospecting/ }),
    ).toBeInTheDocument();
    api.getBoard.mockResolvedValue(fail(401));
    fireEvent.change(screen.getByLabelText("Owner"), {
      target: { value: "unassigned" },
    });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });
});
