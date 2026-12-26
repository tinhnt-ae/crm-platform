import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { pickCustomer, searchIn } from "./customer-picker";
import { WorkspaceOrders } from "@/components/organisms/orders/workspace-orders";
import type { Order } from "@/lib/api/orders";
import type { Role, Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  params: new URLSearchParams(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  usePathname: () => "/workspaces/w1/orders",
  useSearchParams: () => nav.params,
}));

const api = vi.hoisted(() => ({
  listOrders: vi.fn(),
  getOrderSummary: vi.fn(),
  createOrder: vi.fn(),
  updateOrder: vi.fn(),
  archiveOrder: vi.fn(),
  changeOrderStatus: vi.fn(),
}));
vi.mock("@/lib/api/orders", async (original) => ({
  ...(await original<typeof import("@/lib/api/orders")>()),
  ...api,
}));
const contacts = vi.hoisted(() => ({
  searchCustomerChoices: vi.fn(),
  getCustomerChoice: vi.fn(),
}));
vi.mock("@/lib/api/contacts", async (original) => ({
  ...(await original<typeof import("@/lib/api/contacts")>()),
  ...contacts,
}));

const ok = <T,>(data: T) => ({ ok: true as const, data });
const fail = (status: number, code?: string, message = "server text") => ({
  ok: false as const,
  status,
  code,
  message,
});

const order = (number: number, extra: Partial<Order> = {}): Order => ({
  id: `o${number}`,
  workspaceId: "w1",
  number,
  customerId: "c1",
  customerName: "Globex",
  status: "DRAFT",
  itemCount: 1,
  total: 25.5,
  items: [
    {
      id: "i1",
      productName: "Chair",
      quantity: 2,
      unitPrice: 12.75,
      lineTotal: 25.5,
    },
  ],
  createdAt: "2026-12-12T10:00:00Z",
  updatedAt: "2026-12-12T10:00:00Z",
  ...extra,
});

const counts = { draft: 1, paid: 2, fulfilled: 3, cancelled: 4, all: 10 };
const page = (items: Order[], total = items.length) =>
  ok({ items, page: 0, size: 20, total, counts });

const workspace = (role: Role): Workspace => ({
  id: "w1",
  name: "Acme",
  role,
  createdAt: "2026-12-13T00:00:00Z",
});

const renderAs = async (role: Role, items: Order[]) => {
  api.listOrders.mockResolvedValue(page(items));
  render(<WorkspaceOrders workspace={workspace(role)} />);
  await screen.findByRole("group", { name: "Order status" });
};

const lastFilters = () => api.listOrders.mock.calls.at(-1)![1];

beforeEach(() => {
  vi.clearAllMocks();
  nav.params = new URLSearchParams();
  api.getOrderSummary.mockResolvedValue(
    ok({
      awaitingPayment: 1900,
      revenueThisMonth: 28350,
      fulfilledThisMonth: 3,
    }),
  );
  contacts.searchCustomerChoices.mockImplementation(
    searchIn([
      { id: "c1", name: "Globex", archived: false },
      { id: "c2", name: "Old Co", archived: true },
    ]),
  );
});

describe("WorkspaceOrders", () => {
  it("shows a loading state, then the orders with number, total, status and the server totals", async () => {
    api.listOrders.mockResolvedValue(
      page([order(1001, { status: "PAID", itemCount: 3, total: 6150 })]),
    );
    render(<WorkspaceOrders workspace={workspace("SALES")} />);
    expect(
      screen.getByRole("status", { name: "Loading orders" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("#1001")).toBeInTheDocument();
    expect(screen.getByText("$6,150")).toBeInTheDocument();
    expect(screen.getByText("3 items")).toBeInTheDocument();
    expect(
      screen.getByText("Paid", { selector: "[data-slot=badge]" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("$28,350")).toBeInTheDocument();
    expect(screen.getByText("$1,900")).toBeInTheDocument();
  });

  it("shows the status tabs with the backend counts and reloads from the first page on a change", async () => {
    await renderAs("SALES", [order(1001)]);
    const tabs = screen.getByRole("group", { name: "Order status" });
    expect(
      within(tabs).getByRole("button", { name: /^All\s*10/ }),
    ).toBeInTheDocument();
    expect(
      within(tabs).getByRole("button", { name: /^Cancelled\s*4/ }),
    ).toBeInTheDocument();
    fireEvent.click(within(tabs).getByRole("button", { name: /^Paid/ }));
    await waitFor(() => expect(lastFilters().status).toBe("PAID"));
    expect(api.listOrders.mock.calls.at(-1)![2]).toBe(0);
    await pickCustomer(document.body, "Filter by customer", "Globex");
    await waitFor(() => expect(lastFilters().customerId).toBe("c1"));
  });

  it("searches after a pause", async () => {
    await renderAs("SALES", [order(1001)]);
    fireEvent.change(screen.getByLabelText("Search orders"), {
      target: { value: "1002" },
    });
    await waitFor(() => expect(lastFilters().search).toBe("1002"));
  });

  it("hides the write controls from Support and Viewer but still lists and opens orders", async () => {
    for (const role of ["SUPPORT", "VIEWER"] as const) {
      api.listOrders.mockResolvedValue(page([order(1001)]));
      const { unmount } = render(
        <WorkspaceOrders workspace={workspace(role)} />,
      );
      await screen.findByText("#1001");
      expect(
        screen.queryByRole("button", { name: "New order" }),
      ).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole("button", { name: "#1001" }));
      const dialog = await screen.findByRole("dialog");
      expect(within(dialog).getByText("Chair")).toBeInTheDocument();
      expect(
        within(dialog).queryByRole("button", { name: "Mark as paid" }),
      ).not.toBeInTheDocument();
      expect(
        within(dialog).queryByRole("button", { name: "Edit order" }),
      ).not.toBeInTheDocument();
      unmount();
    }
  });

  it("explains an empty workspace and offers the first order", async () => {
    await renderAs("OWNER", []);
    expect(screen.getByText("No orders yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "New order" })).toHaveLength(
      2,
    );
  });

  it("shows an error with a retry", async () => {
    api.listOrders.mockResolvedValueOnce(fail(500));
    render(<WorkspaceOrders workspace={workspace("OWNER")} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("server text");
    api.listOrders.mockResolvedValue(page([order(1001)]));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("#1001")).toBeInTheDocument();
  });

  it("opens an order from anywhere on its row and marks that row while it is open", async () => {
    await renderAs("SALES", [
      order(1001),
      order(1002, { customerName: "Initech" }),
    ]);
    const row = screen.getByText("Initech").closest("tr")!;
    fireEvent.click(screen.getByText("Initech"));
    const dialog = await screen.findByRole("dialog", { name: "Order #1002" });
    expect(row).toHaveAttribute("data-selected", "true");
    expect(
      within(dialog).getByRole("list", { name: "Order items" }),
    ).toHaveTextContent("Chair2 × $12.75$25.50");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(row).not.toHaveAttribute("data-selected"));
  });

  it("moves a draft to paid from the detail and refreshes the list", async () => {
    await renderAs("SALES", [order(1001)]);
    api.changeOrderStatus.mockResolvedValue(
      ok(order(1001, { status: "PAID", paidAt: "2026-12-13T10:00:00Z" })),
    );
    fireEvent.click(screen.getByRole("button", { name: "#1001" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Mark as paid" }),
    );
    await waitFor(() =>
      expect(api.changeOrderStatus).toHaveBeenCalledWith("w1", "o1001", "PAID"),
    );
    expect(
      await within(dialog).findByRole("button", { name: "Mark as fulfilled" }),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", { name: "Edit order" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(api.listOrders.mock.calls.length).toBeGreaterThan(1),
    );
  });

  it("asks twice before cancelling and shows a refused move", async () => {
    await renderAs("SALES", [order(1001, { status: "PAID" })]);
    api.changeOrderStatus.mockResolvedValue(
      fail(409, "order_invalid_transition"),
    );
    fireEvent.click(screen.getByRole("button", { name: "#1001" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Cancel order" }),
    );
    expect(api.changeOrderStatus).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm cancel" }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /can't move to that status/,
    );
  });

  it("validates the form, then creates an order and keeps the typed text on failure", async () => {
    await renderAs("SALES", [order(1001)]);
    fireEvent.click(screen.getAllByRole("button", { name: "New order" })[0]);
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Create order" }),
    );
    expect(
      await within(dialog).findByText("Choose a customer", { selector: "p" }),
    ).toBeInTheDocument();
    expect(api.createOrder).not.toHaveBeenCalled();
    expect(
      within(dialog).queryByRole("option", { name: "Old Co" }),
    ).not.toBeInTheDocument();

    await pickCustomer(dialog, "Customer", "Globex");
    fireEvent.change(within(dialog).getByLabelText("Product name, item 1"), {
      target: { value: "  Chair " },
    });
    fireEvent.change(within(dialog).getByLabelText("Quantity, item 1"), {
      target: { value: "0" },
    });
    fireEvent.change(within(dialog).getByLabelText("Unit price, item 1"), {
      target: { value: "1.234" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Create order" }),
    );
    expect(
      await within(dialog).findByText(/Item 1: Enter a whole number/),
    ).toBeInTheDocument();
    expect(api.createOrder).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Quantity, item 1"), {
      target: { value: "2" },
    });
    fireEvent.change(within(dialog).getByLabelText("Unit price, item 1"), {
      target: { value: "12.75" },
    });
    api.createOrder.mockResolvedValueOnce(fail(409, "customer_archived"));
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Create order" }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /customer is archived/,
    );
    expect(api.createOrder).toHaveBeenCalledWith("w1", {
      customerId: "c1",
      dealId: undefined,
      notes: null,
      items: [{ productName: "Chair", quantity: 2, unitPrice: 12.75 }],
    });
    expect(within(dialog).getByLabelText("Product name, item 1")).toHaveValue(
      "  Chair ",
    );

    api.createOrder.mockResolvedValueOnce(ok(order(1002)));
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Create order" }),
    );
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("adds and removes item lines, at least one stays", async () => {
    await renderAs("SALES", [order(1001)]);
    fireEvent.click(screen.getAllByRole("button", { name: "New order" })[0]);
    const dialog = await screen.findByRole("dialog");
    expect(
      within(dialog).getByRole("button", { name: "Remove item 1" }),
    ).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Add item" }));
    expect(
      within(dialog).getByLabelText("Product name, item 2"),
    ).toBeInTheDocument();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Remove item 1" }),
    );
    expect(
      within(dialog).queryByLabelText("Product name, item 2"),
    ).not.toBeInTheDocument();
  });

  it("edits a draft with its current items", async () => {
    await renderAs("SALES", [order(1001)]);
    api.updateOrder.mockResolvedValue(ok(order(1001, { notes: "Rush" })));
    fireEvent.click(screen.getByRole("button", { name: "#1001" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Edit order" }));
    expect(
      await within(dialog).findByLabelText("Product name, item 1"),
    ).toHaveValue("Chair");
    expect(within(dialog).getByLabelText("Unit price, item 1")).toHaveValue(
      "12.75",
    );
    fireEvent.change(within(dialog).getByLabelText("Notes"), {
      target: { value: "Rush" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save order" }));
    await waitFor(() =>
      expect(api.updateOrder).toHaveBeenCalledWith(
        "w1",
        "o1001",
        expect.objectContaining({ notes: "Rush", customerId: "c1" }),
      ),
    );
  });

  it("fixes the customer of a draft that came from a deal", async () => {
    await renderAs("SALES", [order(1001, { dealId: "d1" })]);
    fireEvent.click(screen.getByRole("button", { name: "#1001" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Edit order" }));
    expect(await within(dialog).findByLabelText("Customer")).toBeDisabled();
  });

  it("opens the form for a won deal from the link, with its customer fixed, and sends the deal", async () => {
    nav.params = new URLSearchParams("dealId=d1&customerId=c1");
    contacts.getCustomerChoice.mockResolvedValue(
      ok({ id: "c1", name: "Globex", archived: false }),
    );
    api.listOrders.mockResolvedValue(page([]));
    render(<WorkspaceOrders workspace={workspace("SALES")} />);
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByLabelText("Customer")).toBeDisabled();
    expect(within(dialog).getByLabelText("Customer")).toHaveValue("Globex");
    expect(nav.replace).toHaveBeenCalledWith("/workspaces/w1/orders");
    fireEvent.change(within(dialog).getByLabelText("Product name, item 1"), {
      target: { value: "Setup" },
    });
    fireEvent.change(within(dialog).getByLabelText("Unit price, item 1"), {
      target: { value: "100" },
    });
    api.createOrder.mockResolvedValue(fail(409, "order_exists_for_deal"));
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Create order" }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /already has an order/,
    );
    expect(api.createOrder.mock.calls[0][1]).toMatchObject({
      dealId: "d1",
      customerId: "c1",
    });
  });

  it("does not open the deal form for a role that cannot write", async () => {
    nav.params = new URLSearchParams("dealId=d1&customerId=c1");
    api.listOrders.mockResolvedValue(page([order(1001)]));
    render(<WorkspaceOrders workspace={workspace("VIEWER")} />);
    await screen.findByText("#1001");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
