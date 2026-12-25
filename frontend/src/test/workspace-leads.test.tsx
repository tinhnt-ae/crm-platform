import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { pickCustomer, searchIn } from "./customer-picker";
import { WorkspaceLeads } from "@/components/organisms/leads/workspace-leads";
import type { Lead } from "@/lib/api/leads";
import type { Role, Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const api = vi.hoisted(() => ({
  listLeads: vi.fn(),
  createLead: vi.fn(),
  updateLead: vi.fn(),
  archiveLead: vi.fn(),
  convertLead: vi.fn(),
}));
vi.mock("@/lib/api/leads", async (original) => ({
  ...(await original<typeof import("@/lib/api/leads")>()),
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

const lead = (id: string, name: string, extra = {}): Lead => ({
  id,
  workspaceId: "w1",
  name,
  source: "WEBSITE",
  status: "NEW",
  createdAt: "2026-12-13T00:00:00Z",
  updatedAt: "2026-12-13T00:00:00Z",
  ...extra,
});

const counts = {
  new: 1,
  contacted: 2,
  qualified: 3,
  lost: 4,
  converted: 5,
  all: 15,
};
const page = (items: Lead[], total = items.length) =>
  ok({ items, page: 0, size: 20, total, counts });

const team = [
  { userId: "u1", email: "hana@acme.test", role: "OWNER" },
  { userId: "u2", email: "bao@acme.test", role: "SALES" },
];

const workspace = (role: Role): Workspace => ({
  id: "w1",
  name: "Acme",
  role,
  createdAt: "2026-12-13T00:00:00Z",
});

const renderAs = async (role: Role, items: Lead[]) => {
  api.listLeads.mockResolvedValue(page(items));
  render(<WorkspaceLeads workspace={workspace(role)} />);
  await screen.findByRole("group", { name: "Lead status" });
};

const lastQuery = () => api.listLeads.mock.calls.at(-1)!;

beforeEach(() => {
  vi.clearAllMocks();
  members.listMembers.mockResolvedValue(ok(team));
  contacts.searchCustomerChoices.mockImplementation(
    searchIn([
      { id: "c1", name: "Globex", archived: false },
      { id: "c2", name: "Old Co", archived: true },
    ]),
  );
});

describe("WorkspaceLeads", () => {
  it("TC-12 shows a loading state, then the leads with status badge and owner", async () => {
    api.listLeads.mockResolvedValue(
      page([
        lead("l1", "Ann", {
          status: "QUALIFIED",
          ownerId: "u2",
          ownerEmail: "bao@acme.test",
        }),
      ]),
    );
    render(<WorkspaceLeads workspace={workspace("SALES")} />);
    expect(
      screen.getByRole("status", { name: "Loading leads" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Ann")).toBeInTheDocument();
    expect(
      screen.getByText("Qualified", { selector: "[data-slot=badge]" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByText("bao@acme.test", { selector: "td *" }),
      ).toBeInTheDocument(),
    );
  });

  it("TC-12 shows the status tabs with the backend counts", async () => {
    await renderAs("SALES", [lead("l1", "Ann")]);
    const tabs = screen.getByRole("group", { name: "Lead status" });
    expect(
      within(tabs).getByRole("button", { name: /^All\s*15/ }),
    ).toBeInTheDocument();
    expect(
      within(tabs).getByRole("button", { name: /^Lost\s*4/ }),
    ).toBeInTheDocument();
  });

  it("TC-12 reloads from the first page when a tab, source or owner is chosen", async () => {
    await renderAs("SALES", [lead("l1", "Ann")]);
    fireEvent.click(screen.getByRole("button", { name: /^Qualified/ }));
    await waitFor(() =>
      expect(lastQuery()[1]).toMatchObject({ status: "QUALIFIED" }),
    );
    fireEvent.change(screen.getByLabelText("Filter by source"), {
      target: { value: "REFERRAL" },
    });
    await waitFor(() =>
      expect(lastQuery()[1]).toMatchObject({ source: "REFERRAL" }),
    );
    fireEvent.change(screen.getByLabelText("Filter by owner"), {
      target: { value: "unassigned" },
    });
    await waitFor(() =>
      expect(lastQuery()[1]).toMatchObject({ owner: "unassigned" }),
    );
    expect(lastQuery()[2]).toBe(0);
  });

  it("TC-12 searches after a pause and keeps the box focused", async () => {
    await renderAs("SALES", [lead("l1", "Ann")]);
    const box = screen.getByRole("searchbox", { name: "Search leads" });
    box.focus();
    fireEvent.change(box, { target: { value: "acme" } });
    await waitFor(() =>
      expect(lastQuery()[1]).toMatchObject({ search: "acme" }),
    );
    await screen.findByText("Ann");
    expect(box).toHaveFocus();
  });

  it("shows an empty state with an add action, and a different one when filtered", async () => {
    await renderAs("SALES", []);
    expect(screen.getByText("No leads yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Add lead" })).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: /^Lost/ }));
    expect(await screen.findByText("No matching leads")).toBeInTheDocument();
  });

  it("TC-15 shows an error with Retry that reloads", async () => {
    api.listLeads.mockResolvedValueOnce(fail(500, undefined, "boom"));
    render(<WorkspaceLeads workspace={workspace("SALES")} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("boom");
    api.listLeads.mockResolvedValueOnce(page([lead("l1", "Ann")]));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Ann")).toBeInTheDocument();
  });

  it("redirects to login on 401", async () => {
    api.listLeads.mockResolvedValue(fail(401));
    render(<WorkspaceLeads workspace={workspace("SALES")} />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });

  it("TC-16 a Viewer sees no write controls", async () => {
    await renderAs("VIEWER", [lead("l1", "Ann")]);
    for (const name of ["Add lead", "Edit Ann", "Archive Ann", "Convert Ann"])
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
  });

  it("shows a lead whose owner left the workspace as unassigned", async () => {
    await renderAs("SALES", [
      lead("l1", "Ann", { ownerId: "gone", ownerEmail: "gone@acme.test" }),
    ]);
    await waitFor(() => expect(members.listMembers).toHaveBeenCalled());
    expect(screen.queryByText("gone@acme.test")).not.toBeInTheDocument();
    expect(screen.getAllByText("Unassigned").length).toBeGreaterThan(0);
  });

  it("creates a lead and refreshes the list", async () => {
    await renderAs("SALES", []);
    api.createLead.mockResolvedValue(ok(lead("l2", "Zed")));
    fireEvent.click(screen.getAllByRole("button", { name: "Add lead" })[0]);
    const form = await screen.findByRole("form", { name: "Add a lead" });
    fireEvent.change(within(form).getByLabelText("Name"), {
      target: { value: "Zed" },
    });
    fireEvent.change(within(form).getByLabelText("Source"), {
      target: { value: "REFERRAL" },
    });
    fireEvent.click(within(form).getByRole("button", { name: "Add lead" }));
    await waitFor(() =>
      expect(api.createLead).toHaveBeenCalledWith(
        "w1",
        expect.objectContaining({
          name: "Zed",
          source: "REFERRAL",
          status: "NEW",
          ownerId: null,
        }),
      ),
    );
    await waitFor(() =>
      expect(api.listLeads.mock.calls.length).toBeGreaterThan(1),
    );
  });

  it("does not submit a lead without a name", async () => {
    await renderAs("SALES", []);
    fireEvent.click(screen.getAllByRole("button", { name: "Add lead" })[0]);
    const form = await screen.findByRole("form", { name: "Add a lead" });
    fireEvent.click(within(form).getByRole("button", { name: "Add lead" }));
    expect(
      await within(form).findByText("Enter a lead name"),
    ).toBeInTheDocument();
    expect(api.createLead).not.toHaveBeenCalled();
  });

  it("keeps the form open and shows the message when the backend refuses", async () => {
    await renderAs("SALES", [lead("l1", "Ann")]);
    api.updateLead.mockResolvedValue(fail(404, "owner_not_found"));
    fireEvent.click(screen.getByRole("button", { name: "Edit Ann" }));
    const form = await screen.findByRole("form", { name: "Edit Ann" });
    fireEvent.click(within(form).getByRole("button", { name: "Save changes" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent(
      /no longer a member/,
    );
  });

  it("archives only after a confirmation", async () => {
    await renderAs("SALES", [lead("l1", "Ann")]);
    api.archiveLead.mockResolvedValue({ ok: true as const, data: undefined });
    fireEvent.click(screen.getByRole("button", { name: "Archive Ann" }));
    expect(api.archiveLead).not.toHaveBeenCalled();
    const group = screen.getByRole("group", { name: "Confirm archiving Ann" });
    fireEvent.click(within(group).getByRole("button", { name: "Archive" }));
    await waitFor(() =>
      expect(api.archiveLead).toHaveBeenCalledWith("w1", "l1"),
    );
  });

  it("pages through the results", async () => {
    api.listLeads.mockResolvedValue(page([lead("l1", "Ann")], 45));
    render(<WorkspaceLeads workspace={workspace("SALES")} />);
    await screen.findByText("Ann");
    expect(screen.getByText(/1-1 of 45/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await waitFor(() => expect(lastQuery()[2]).toBe(1));
  });

  it("steps back to the last page when archiving empties the current one", async () => {
    api.listLeads.mockResolvedValue(page([lead("l1", "Ann")], 21));
    render(<WorkspaceLeads workspace={workspace("SALES")} />);
    await screen.findByText("Ann");
    api.listLeads.mockResolvedValue(page([lead("l2", "Zed")], 21));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Zed");
    expect(lastQuery()[2]).toBe(1);
    // After the archive the backend has 20 leads left, so page 1 is empty.
    api.archiveLead.mockResolvedValue({ ok: true as const, data: undefined });
    api.listLeads.mockImplementation(async (_w, _f, p: number) =>
      p === 1 ? page([], 20) : page([lead("l1", "Ann")], 20),
    );
    fireEvent.click(screen.getByRole("button", { name: "Archive Zed" }));
    const group = screen.getByRole("group", { name: "Confirm archiving Zed" });
    fireEvent.click(within(group).getByRole("button", { name: "Archive" }));
    expect(await screen.findByText("Ann")).toBeInTheDocument();
    expect(lastQuery()[2]).toBe(0);
  });

  it("TC-32 converts a lead into a new customer and refreshes the list", async () => {
    await renderAs("SALES", [lead("l1", "Ann", { company: "Blue Ltd" })]);
    api.convertLead.mockResolvedValue(ok({}));
    fireEvent.click(screen.getByRole("button", { name: "Convert Ann" }));
    const form = await screen.findByRole("form", { name: "Convert Ann" });
    expect(
      within(form).getByPlaceholderText("New customer: Blue Ltd"),
    ).toBeInTheDocument();
    fireEvent.click(within(form).getByRole("button", { name: "Convert lead" }));
    await waitFor(() =>
      expect(api.convertLead).toHaveBeenCalledWith("w1", "l1", undefined),
    );
    await waitFor(() => expect(api.listLeads).toHaveBeenCalledTimes(2));
  });

  it("TC-32 converts into an existing active customer, never an archived one", async () => {
    await renderAs("SALES", [lead("l1", "Ann")]);
    api.convertLead.mockResolvedValue(ok({}));
    fireEvent.click(screen.getByRole("button", { name: "Convert Ann" }));
    const form = await screen.findByRole("form", { name: "Convert Ann" });
    fireEvent.mouseDown(within(form).getByLabelText("Customer"));
    await screen.findByRole("option", { name: "Globex" });
    expect(
      screen.queryByRole("option", { name: /Old Co/ }),
    ).not.toBeInTheDocument();
    await pickCustomer(form, "Customer", "Globex");
    fireEvent.click(within(form).getByRole("button", { name: "Convert lead" }));
    await waitFor(() =>
      expect(api.convertLead).toHaveBeenCalledWith("w1", "l1", "c1"),
    );
  });

  it("TC-33 keeps the dialog open and explains a refused conversion", async () => {
    await renderAs("SALES", [lead("l1", "Ann")]);
    api.convertLead.mockResolvedValue(fail(409, "customer_limit_reached"));
    fireEvent.click(screen.getByRole("button", { name: "Convert Ann" }));
    const form = await screen.findByRole("form", { name: "Convert Ann" });
    fireEvent.click(within(form).getByRole("button", { name: "Convert lead" }));
    expect(await within(form).findByRole("alert")).toHaveTextContent(
      /customer limit/i,
    );
  });

  it("TC-34 offers conversion only for open leads and only to writers", async () => {
    await renderAs("SALES", [
      lead("l1", "Open"),
      lead("l2", "Gone", { status: "LOST" }),
      lead("l3", "Done", { status: "CONVERTED" }),
    ]);
    expect(
      screen.getByRole("button", { name: "Convert Open" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Convert Gone" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Convert Done" }),
    ).not.toBeInTheDocument();
    // A converted lead cannot be edited and links to the customers instead.
    expect(
      screen.queryByRole("button", { name: "Edit Done" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Done/ })).toHaveAttribute(
      "href",
      "/workspaces/w1/customers",
    );
  });

  it("TC-34 hides the convert control from a viewer", async () => {
    await renderAs("VIEWER", [lead("l1", "Open")]);
    expect(
      screen.queryByRole("button", { name: "Convert Open" }),
    ).not.toBeInTheDocument();
  });

  it("TC-35 shows a Converted tab that filters the list", async () => {
    await renderAs("SALES", [lead("l1", "Ann")]);
    fireEvent.click(screen.getByRole("button", { name: /^Converted\s*5/ }));
    await waitFor(() =>
      expect(lastQuery()[1]).toMatchObject({ status: "CONVERTED" }),
    );
  });

  it("TC-34 a viewer still gets the customers link on a converted lead", async () => {
    await renderAs("VIEWER", [lead("l3", "Done", { status: "CONVERTED" })]);
    expect(screen.getByRole("link", { name: /Done/ })).toHaveAttribute(
      "href",
      "/workspaces/w1/customers",
    );
  });

  it("TC-12 keeps every row's action icons in the same three slots", async () => {
    await renderAs("SALES", [
      lead("l1", "Open lead"),
      lead("l2", "Done lead", { status: "CONVERTED" }),
    ]);
    const slotOf = (name: string) => {
      const button = screen.getByRole(
        name.startsWith("View") ? "link" : "button",
        { name },
      );
      const slot = button.parentElement!;
      return [...slot.parentElement!.children].indexOf(slot);
    };
    expect(slotOf("Archive Open lead")).toBe(2);
    expect(slotOf("Archive Done lead")).toBe(2);
    expect(slotOf("Convert Open lead")).toBe(0);
    expect(slotOf("Edit Open lead")).toBe(1);
    expect(slotOf("View customers for Done lead")).toBe(1);
    expect(
      screen.queryByRole("button", { name: "Convert Done lead" }),
    ).toBeNull();
  });
});
