import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceCustomers } from "@/components/organisms/customers/workspace-customers";
import type { Customer } from "@/lib/api/customers";
import type { Role, Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const api = vi.hoisted(() => ({
  listCustomers: vi.fn(),
  createCustomer: vi.fn(),
  updateCustomer: vi.fn(),
  archiveCustomer: vi.fn(),
}));
vi.mock("@/lib/api/customers", async (original) => ({
  ...(await original<typeof import("@/lib/api/customers")>()),
  ...api,
}));

const ok = <T,>(data: T) => ({ ok: true as const, data });
const fail = (status: number, code?: string, message = "server text") => ({
  ok: false as const,
  status,
  code,
  message,
});

const customer = (id: string, name: string, extra = {}): Customer => ({
  id,
  workspaceId: "w1",
  name,
  status: "ACTIVE",
  createdAt: "2026-12-13T00:00:00Z",
  updatedAt: "2026-12-13T00:00:00Z",
  ...extra,
});

const page = (items: Customer[], total = items.length) => ({
  items,
  page: 0,
  size: 20,
  total,
});

const workspace = (role: Role): Workspace => ({
  id: "w1",
  name: "Acme",
  role,
  createdAt: "2026-12-13T00:00:00Z",
});

const renderAs = async (role: Role, items: Customer[]) => {
  api.listCustomers.mockResolvedValue(ok(page(items)));
  render(<WorkspaceCustomers workspace={workspace(role)} />);
  await screen.findByRole("group", { name: "Customer status" });
};

beforeEach(() => vi.clearAllMocks());

describe("WorkspaceCustomers", () => {
  it("shows a loading state, then the customers with their details", async () => {
    api.listCustomers.mockResolvedValue(
      ok(page([customer("c1", "Globex", { company: "Globex Inc" })])),
    );
    render(<WorkspaceCustomers workspace={workspace("SALES")} />);
    expect(
      screen.getByRole("status", { name: "Loading customers" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Globex")).toBeInTheDocument();
    expect(screen.getByText("Globex Inc")).toBeInTheDocument();
  });

  it("counts the customers of the shown status in its tab", async () => {
    await renderAs("SALES", [customer("c1", "Globex")]);
    const tabs = screen.getByRole("group", { name: "Customer status" });
    expect(
      within(tabs).getByRole("button", { name: /^Active\s*1$/ }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      within(tabs).getByRole("button", { name: "Archived" }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps the tabs and the rows in place while the other status loads", async () => {
    await renderAs("SALES", [customer("c1", "Globex")]);
    let answer: (value: unknown) => void = () => {};
    api.listCustomers.mockReturnValue(
      new Promise((resolve) => {
        answer = resolve;
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Archived" }));
    expect(
      screen.queryByRole("status", { name: "Loading customers" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Globex")).toBeInTheDocument();
    // The old total is not shown as the count of the new tab.
    expect(screen.getByRole("button", { name: "Archived" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    answer(ok(page([])));
    expect(
      await screen.findByText("No archived customers"),
    ).toBeInTheDocument();
  });

  it("still ends in the error state when effects run twice, as in development", async () => {
    api.listCustomers.mockResolvedValue(fail(500, undefined, "boom"));
    render(
      <StrictMode>
        <WorkspaceCustomers workspace={workspace("SALES")} />
      </StrictMode>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
  });

  it("shows an empty state", async () => {
    await renderAs("SALES", []);
    expect(screen.getByText("No customers yet")).toBeInTheDocument();
    expect(
      screen.getAllByRole("button", { name: "Add customer" }),
    ).toHaveLength(2);
  });

  it("shows an error with Retry that reloads", async () => {
    api.listCustomers.mockResolvedValueOnce(fail(500, undefined, "boom"));
    render(<WorkspaceCustomers workspace={workspace("SALES")} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
    api.listCustomers.mockResolvedValueOnce(
      ok(page([customer("c1", "Acorn")])),
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Acorn")).toBeInTheDocument();
  });

  it("redirects to login on 401", async () => {
    api.listCustomers.mockResolvedValue(fail(401, undefined));
    render(<WorkspaceCustomers workspace={workspace("SALES")} />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });

  it("AC-02 a Viewer sees no write controls", async () => {
    await renderAs("VIEWER", [customer("c1", "Globex")]);
    expect(
      screen.queryByRole("button", { name: "Add customer" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Edit Globex" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Archive Globex" }),
    ).not.toBeInTheDocument();
  });

  it("TC-01 adds a customer and refreshes the list", async () => {
    await renderAs("SUPPORT", []);
    api.createCustomer.mockResolvedValue(ok(customer("c1", "Initech")));
    fireEvent.click(screen.getAllByRole("button", { name: "Add customer" })[0]);
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Initech" },
    });
    api.listCustomers.mockResolvedValue(ok(page([customer("c1", "Initech")])));
    fireEvent.click(screen.getByRole("button", { name: "Add customer" }));
    expect(await screen.findByText("Initech")).toBeInTheDocument();
    expect(api.createCustomer).toHaveBeenCalledWith(
      "w1",
      expect.objectContaining({ name: "Initech" }),
    );
    expect(
      screen.queryByRole("form", { name: "Add a customer" }),
    ).not.toBeInTheDocument();
  });

  it("TC-06 validates the name and email before calling the backend", async () => {
    await renderAs("SALES", []);
    fireEvent.click(screen.getAllByRole("button", { name: "Add customer" })[0]);
    const form = screen.getByRole("form", { name: "Add a customer" });
    fireEvent.change(within(form).getByLabelText("Email"), {
      target: { value: "nope" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Add customer" }));
    expect(await screen.findByText("Enter a customer name")).toBeVisible();
    expect(screen.getByText("Enter a valid email address")).toBeVisible();
    expect(api.createCustomer).not.toHaveBeenCalled();
  });

  it("TC-11 keeps the typed values and shows the error when the request fails", async () => {
    await renderAs("SALES", []);
    api.createCustomer.mockResolvedValue(
      fail(500, undefined, "Could not add the customer"),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Add customer" })[0]);
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "Initech" },
    });
    const form = screen.getByRole("form", { name: "Add a customer" });
    fireEvent.click(within(form).getByRole("button", { name: "Add customer" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent(
      "Could not add the customer",
    );
    expect(screen.getByLabelText("Name")).toHaveValue("Initech");
  });

  it("TC-07 explains the customer limit", async () => {
    await renderAs("SALES", []);
    api.createCustomer.mockResolvedValue(
      fail(409, "customer_limit_reached", "x"),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Add customer" })[0]);
    fireEvent.change(screen.getByLabelText("Name"), {
      target: { value: "One too many" },
    });
    const form = screen.getByRole("form", { name: "Add a customer" });
    fireEvent.click(within(form).getByRole("button", { name: "Add customer" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent(
      /reached its customer limit/,
    );
  });

  it("edits a customer", async () => {
    await renderAs("ADMIN", [customer("c1", "Globex")]);
    api.updateCustomer.mockResolvedValue(ok(customer("c1", "Globex Corp")));
    fireEvent.click(screen.getByRole("button", { name: "Edit Globex" }));
    const input = screen.getByLabelText("Name");
    expect(input).toHaveValue("Globex");
    fireEvent.change(input, { target: { value: "Globex Corp" } });
    api.listCustomers.mockResolvedValue(
      ok(page([customer("c1", "Globex Corp")])),
    );
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Globex Corp")).toBeInTheDocument();
    expect(api.updateCustomer).toHaveBeenCalledWith(
      "w1",
      "c1",
      expect.objectContaining({ name: "Globex Corp" }),
    );
  });

  it("TC-02 archives after confirmation and the customer leaves the list", async () => {
    await renderAs("OWNER", [customer("c1", "Globex")]);
    api.archiveCustomer.mockResolvedValue(ok(undefined));
    fireEvent.click(screen.getByRole("button", { name: "Archive Globex" }));
    expect(api.archiveCustomer).not.toHaveBeenCalled();
    api.listCustomers.mockResolvedValue(ok(page([])));
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await waitFor(() =>
      expect(api.archiveCustomer).toHaveBeenCalledWith("w1", "c1"),
    );
    expect(await screen.findByText(/No customers yet/)).toBeInTheDocument();
  });

  it("shows a refused archive instead of a false success", async () => {
    await renderAs("OWNER", [customer("c1", "Globex")]);
    api.archiveCustomer.mockResolvedValue(fail(403, "forbidden"));
    fireEvent.click(screen.getByRole("button", { name: "Archive Globex" }));
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your role doesn't allow that.",
    );
    expect(screen.getByText("Globex")).toBeInTheDocument();
  });

  it("switches to archived customers, which have no write controls", async () => {
    await renderAs("OWNER", []);
    api.listCustomers.mockResolvedValue(
      ok(page([customer("c2", "Old Co", { status: "ARCHIVED" })])),
    );
    fireEvent.click(screen.getByRole("button", { name: "Archived" }));
    expect(await screen.findByText("Old Co")).toBeInTheDocument();
    expect(api.listCustomers).toHaveBeenLastCalledWith("w1", "ARCHIVED", 0);
    expect(
      screen.queryByRole("button", { name: "Archive Old Co" }),
    ).not.toBeInTheDocument();
  });

  it("pages through a long list", async () => {
    api.listCustomers.mockResolvedValue(
      ok({ items: [customer("c1", "First")], page: 0, size: 20, total: 45 }),
    );
    render(<WorkspaceCustomers workspace={workspace("SALES")} />);
    await screen.findByText(/1-1 of 45/);
    api.listCustomers.mockResolvedValue(
      ok({ items: [customer("c21", "Second")], page: 1, size: 20, total: 45 }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Second")).toBeInTheDocument();
    expect(api.listCustomers).toHaveBeenLastCalledWith("w1", "ACTIVE", 1);
  });
});
