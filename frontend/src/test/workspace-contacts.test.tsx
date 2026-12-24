import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceContacts } from "@/components/organisms/workspace-contacts";
import type { Contact } from "@/lib/api/contacts";
import type { Role, Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const api = vi.hoisted(() => ({
  listContacts: vi.fn(),
  listCustomerChoices: vi.fn(),
  createContact: vi.fn(),
  updateContact: vi.fn(),
  archiveContact: vi.fn(),
}));
vi.mock("@/lib/api/contacts", async (original) => ({
  ...(await original<typeof import("@/lib/api/contacts")>()),
  ...api,
}));

const ok = <T,>(data: T) => ({ ok: true as const, data });
const fail = (status: number, code?: string, message = "server text") => ({
  ok: false as const,
  status,
  code,
  message,
});

const contact = (id: string, name: string, extra = {}): Contact => ({
  id,
  workspaceId: "w1",
  customerId: "c1",
  name,
  status: "ACTIVE",
  createdAt: "2026-12-13T00:00:00Z",
  updatedAt: "2026-12-13T00:00:00Z",
  ...extra,
});

const page = (items: Contact[], total = items.length) => ({
  items,
  page: 0,
  size: 20,
  total,
});

const choices = [
  { id: "c1", name: "Globex", archived: false },
  { id: "c2", name: "Initech", archived: false },
  { id: "c3", name: "Old Co", archived: true },
];

const workspace = (role: Role): Workspace => ({
  id: "w1",
  name: "Acme",
  role,
  createdAt: "2026-12-13T00:00:00Z",
});

const renderAs = async (role: Role, items: Contact[]) => {
  api.listContacts.mockResolvedValue(ok(page(items)));
  render(<WorkspaceContacts workspace={workspace(role)} />);
  await screen.findByRole("group", { name: "Contact status" });
};

beforeEach(() => {
  vi.clearAllMocks();
  api.listCustomerChoices.mockResolvedValue(ok(choices));
});

describe("WorkspaceContacts", () => {
  it("TC-03 shows a loading state, then the contacts with their customer", async () => {
    api.listContacts.mockResolvedValue(
      ok(page([contact("p1", "Ann", { jobTitle: "CTO" })])),
    );
    render(<WorkspaceContacts workspace={workspace("SALES")} />);
    expect(
      screen.getByRole("status", { name: "Loading contacts" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Ann")).toBeInTheDocument();
    expect(screen.getByText("CTO")).toBeInTheDocument();
    expect(screen.getAllByText("Globex").length).toBeGreaterThan(0);
  });

  it("shows an empty state with an add action", async () => {
    await renderAs("SALES", []);
    expect(screen.getByText("No contacts yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Add contact" })).toHaveLength(
      2,
    );
  });

  it("asks for a customer first when there is none, and hides Add contact", async () => {
    api.listCustomerChoices.mockResolvedValue(ok([]));
    await renderAs("SALES", []);
    expect(screen.getByText(/Add a customer first/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Add contact" }),
    ).not.toBeInTheDocument();
  });

  it("shows an error with Retry that reloads", async () => {
    api.listContacts.mockResolvedValueOnce(fail(500, undefined, "boom"));
    render(<WorkspaceContacts workspace={workspace("SALES")} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
    api.listContacts.mockResolvedValueOnce(ok(page([contact("p1", "Ann")])));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Ann")).toBeInTheDocument();
  });

  it("redirects to login on 401", async () => {
    api.listContacts.mockResolvedValue(fail(401, undefined));
    render(<WorkspaceContacts workspace={workspace("SALES")} />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });

  it("TC-04 a Viewer sees no write controls", async () => {
    await renderAs("VIEWER", [contact("p1", "Ann")]);
    for (const name of ["Add contact", "Edit Ann", "Archive Ann"])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  });

  it("TC-01 adds a contact under a chosen customer and refreshes the list", async () => {
    await renderAs("SUPPORT", []);
    api.createContact.mockResolvedValue(ok(contact("p1", "Ann")));
    fireEvent.click(screen.getAllByRole("button", { name: "Add contact" })[0]);
    const form = screen.getByRole("form", { name: "Add a contact" });
    // archived customers cannot be chosen for a new contact
    expect(
      within(form).queryByRole("option", { name: /Old Co/ }),
    ).not.toBeInTheDocument();
    fireEvent.change(within(form).getByLabelText("Customer"), {
      target: { value: "c2" },
    });
    fireEvent.change(within(form).getByLabelText("Name"), {
      target: { value: "Ann" },
    });
    api.listContacts.mockResolvedValue(ok(page([contact("p1", "Ann")])));
    fireEvent.click(within(form).getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Ann")).toBeInTheDocument();
    expect(api.createContact).toHaveBeenCalledWith(
      "w1",
      expect.objectContaining({ customerId: "c2", name: "Ann" }),
    );
    expect(
      screen.queryByRole("form", { name: "Add a contact" }),
    ).not.toBeInTheDocument();
  });

  it("TC-06 validates customer, name and email before calling the backend", async () => {
    await renderAs("SALES", []);
    fireEvent.click(screen.getAllByRole("button", { name: "Add contact" })[0]);
    const form = screen.getByRole("form", { name: "Add a contact" });
    fireEvent.change(within(form).getByLabelText("Email (optional)"), {
      target: { value: "nope" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Add contact" }));
    expect(await screen.findByText("Choose a customer")).toBeVisible();
    expect(screen.getByText("Enter a contact name")).toBeVisible();
    expect(screen.getByText("Enter a valid email address")).toBeVisible();
    expect(api.createContact).not.toHaveBeenCalled();
  });

  it("TC-08 shows the archived-customer error and keeps the typed values", async () => {
    await renderAs("SALES", []);
    api.createContact.mockResolvedValue(fail(409, "customer_archived", "x"));
    fireEvent.click(screen.getAllByRole("button", { name: "Add contact" })[0]);
    const form = screen.getByRole("form", { name: "Add a contact" });
    fireEvent.change(within(form).getByLabelText("Customer"), {
      target: { value: "c1" },
    });
    fireEvent.change(within(form).getByLabelText("Name"), {
      target: { value: "Ann" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Add contact" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent(
      /customer is archived/,
    );
    expect(within(form).getByLabelText("Name")).toHaveValue("Ann");
  });

  it("TC-02 edits a contact and can re-assign it", async () => {
    await renderAs("ADMIN", [contact("p1", "Ann")]);
    api.updateContact.mockResolvedValue(ok(contact("p1", "Ann B")));
    fireEvent.click(screen.getByRole("button", { name: "Edit Ann" }));
    const form = screen.getByRole("form", { name: "Edit Ann" });
    expect(within(form).getByLabelText("Customer")).toHaveValue("c1");
    fireEvent.change(within(form).getByLabelText("Customer"), {
      target: { value: "c2" },
    });
    fireEvent.change(within(form).getByLabelText("Name"), {
      target: { value: "Ann B" },
    });
    api.listContacts.mockResolvedValue(
      ok(page([contact("p1", "Ann B", { customerId: "c2" })])),
    );
    fireEvent.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Ann B")).toBeInTheDocument();
    expect(api.updateContact).toHaveBeenCalledWith(
      "w1",
      "p1",
      expect.objectContaining({ customerId: "c2", name: "Ann B" }),
    );
  });

  it("TC-07 archives after confirmation and the contact leaves the list", async () => {
    await renderAs("OWNER", [contact("p1", "Ann")]);
    api.archiveContact.mockResolvedValue(ok(undefined));
    fireEvent.click(screen.getByRole("button", { name: "Archive Ann" }));
    expect(api.archiveContact).not.toHaveBeenCalled();
    api.listContacts.mockResolvedValue(ok(page([])));
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    await waitFor(() =>
      expect(api.archiveContact).toHaveBeenCalledWith("w1", "p1"),
    );
    expect(await screen.findByText(/No contacts yet/)).toBeInTheDocument();
  });

  it("shows a refused archive instead of a false success", async () => {
    await renderAs("OWNER", [contact("p1", "Ann")]);
    api.archiveContact.mockResolvedValue(fail(403, "forbidden"));
    fireEvent.click(screen.getByRole("button", { name: "Archive Ann" }));
    fireEvent.click(screen.getByRole("button", { name: "Archive" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your role doesn't allow that.",
    );
    expect(screen.getByText("Ann")).toBeInTheDocument();
  });

  it("filters by status; archived contacts have no write controls", async () => {
    await renderAs("OWNER", []);
    api.listContacts.mockResolvedValue(
      ok(page([contact("p2", "Old Pal", { status: "ARCHIVED" })])),
    );
    fireEvent.click(screen.getByRole("button", { name: "Archived" }));
    expect(await screen.findByText("Old Pal")).toBeInTheDocument();
    expect(api.listContacts).toHaveBeenLastCalledWith(
      "w1",
      "ARCHIVED",
      undefined,
      0,
    );
    expect(
      screen.queryByRole("button", { name: "Archive Old Pal" }),
    ).not.toBeInTheDocument();
  });

  it("filters by customer and preselects it when adding", async () => {
    await renderAs("OWNER", []);
    api.listContacts.mockResolvedValue(ok(page([])));
    fireEvent.change(screen.getByLabelText("Filter by customer"), {
      target: { value: "c2" },
    });
    await screen.findByText(/This customer has no contacts yet/);
    expect(api.listContacts).toHaveBeenLastCalledWith("w1", "ACTIVE", "c2", 0);
    fireEvent.click(screen.getAllByRole("button", { name: "Add contact" })[0]);
    const form = screen.getByRole("form", { name: "Add a contact" });
    expect(within(form).getByLabelText("Customer")).toHaveValue("c2");
  });

  it("pages through a long list", async () => {
    api.listContacts.mockResolvedValue(
      ok({ items: [contact("p1", "First")], page: 0, size: 20, total: 45 }),
    );
    render(<WorkspaceContacts workspace={workspace("SALES")} />);
    await screen.findByText(/Showing 1-1 of 45/);
    api.listContacts.mockResolvedValue(
      ok({ items: [contact("p21", "Second")], page: 1, size: 20, total: 45 }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("Second")).toBeInTheDocument();
    expect(api.listContacts).toHaveBeenLastCalledWith(
      "w1",
      "ACTIVE",
      undefined,
      1,
    );
  });
});
