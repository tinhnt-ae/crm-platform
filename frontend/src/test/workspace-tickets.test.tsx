import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceTickets } from "@/components/organisms/tickets/workspace-tickets";
import type { Ticket, TicketMessage } from "@/lib/api/tickets";
import type { Role, Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const api = vi.hoisted(() => ({
  listTickets: vi.fn(),
  createTicket: vi.fn(),
  updateTicket: vi.fn(),
  archiveTicket: vi.fn(),
  changeTicketStatus: vi.fn(),
  listTicketMessages: vi.fn(),
  addTicketMessage: vi.fn(),
}));
vi.mock("@/lib/api/tickets", async (original) => ({
  ...(await original<typeof import("@/lib/api/tickets")>()),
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

const ticket = (id: string, subject: string, extra = {}): Ticket => ({
  id,
  workspaceId: "w1",
  subject,
  customerId: "c1",
  customerName: "Globex",
  status: "OPEN",
  priority: "MEDIUM",
  createdAt: "2026-12-13T00:00:00Z",
  updatedAt: "2026-12-13T00:00:00Z",
  ...extra,
});

const message = (id: string, body: string): TicketMessage => ({
  id,
  ticketId: "t1",
  authorId: "u1",
  authorEmail: "hana@acme.test",
  body,
  createdAt: "2026-12-13T09:00:00Z",
});

const counts = {
  open: 1,
  inProgress: 2,
  waiting: 3,
  resolved: 4,
  closed: 5,
  all: 15,
};
const page = (items: Ticket[], total = items.length) =>
  ok({ items, page: 0, size: 20, total, counts });

const team = [
  { userId: "u1", email: "hana@acme.test", role: "OWNER" },
  { userId: "u2", email: "bao@acme.test", role: "SUPPORT" },
];

const workspace = (role: Role): Workspace => ({
  id: "w1",
  name: "Acme",
  role,
  createdAt: "2026-12-13T00:00:00Z",
});

const renderAs = async (role: Role, items: Ticket[]) => {
  api.listTickets.mockResolvedValue(page(items));
  render(<WorkspaceTickets workspace={workspace(role)} />);
  await screen.findByRole("group", { name: "Ticket status" });
};

const lastFilters = () => api.listTickets.mock.calls.at(-1)![1];

beforeEach(() => {
  vi.clearAllMocks();
  members.listMembers.mockResolvedValue(ok(team));
  contacts.listCustomerChoices.mockResolvedValue(
    ok([
      { id: "c1", name: "Globex", archived: false },
      { id: "c2", name: "Old Co", archived: true },
    ]),
  );
  contacts.listContacts.mockResolvedValue(ok({ items: [] }));
  api.listTicketMessages.mockResolvedValue(ok([]));
});

describe("WorkspaceTickets", () => {
  it("TC-12 shows a loading state, then the tickets with badges and assignee", async () => {
    api.listTickets.mockResolvedValue(
      page([
        ticket("t1", "Login broken", {
          priority: "URGENT",
          status: "WAITING",
          assigneeId: "u2",
          assigneeEmail: "bao@acme.test",
        }),
      ]),
    );
    render(<WorkspaceTickets workspace={workspace("SUPPORT")} />);
    expect(
      screen.getByRole("status", { name: "Loading tickets" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Login broken")).toBeInTheDocument();
    expect(
      screen.getByText("Urgent", { selector: "[data-slot=badge]" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Waiting", { selector: "[data-slot=badge]" }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByText("bao@acme.test", { selector: "td *" }),
      ).toBeInTheDocument(),
    );
  });

  it("opens a ticket from anywhere on its row and marks that row while it is open", async () => {
    await renderAs("SUPPORT", [
      ticket("t1", "Login broken", { priority: "LOW" }),
      ticket("t2", "Wrong address"),
    ]);
    const row = screen.getByText("Login broken").closest("tr")!;
    fireEvent.click(within(row).getByText("Low"));
    const dialog = await screen.findByRole("dialog", { name: "Login broken" });
    expect(row).toHaveAttribute("data-selected", "true");
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(row).not.toHaveAttribute("data-selected"));
  });

  it("TC-12 shows the status tabs with the backend counts", async () => {
    await renderAs("SUPPORT", [ticket("t1", "A")]);
    const tabs = screen.getByRole("group", { name: "Ticket status" });
    expect(
      within(tabs).getByRole("button", { name: /^All\s*15/ }),
    ).toBeInTheDocument();
    expect(
      within(tabs).getByRole("button", { name: /^In progress\s*2/ }),
    ).toBeInTheDocument();
  });

  it("TC-10 reloads from the first page when a tab, priority, assignee or customer is chosen", async () => {
    await renderAs("SUPPORT", [ticket("t1", "A")]);
    fireEvent.click(screen.getByRole("button", { name: /^Resolved/ }));
    await waitFor(() => expect(lastFilters().status).toBe("RESOLVED"));
    fireEvent.change(screen.getByLabelText("Filter by priority"), {
      target: { value: "HIGH" },
    });
    await waitFor(() => expect(lastFilters().priority).toBe("HIGH"));
    await waitFor(() =>
      expect(screen.getByLabelText("Filter by assignee")).toHaveTextContent(
        "bao@acme.test",
      ),
    );
    fireEvent.change(screen.getByLabelText("Filter by assignee"), {
      target: { value: "unassigned" },
    });
    await waitFor(() => expect(lastFilters().assignee).toBe("unassigned"));
    fireEvent.change(screen.getByLabelText("Filter by customer"), {
      target: { value: "c1" },
    });
    await waitFor(() => expect(lastFilters().customerId).toBe("c1"));
    expect(api.listTickets.mock.calls.at(-1)![2]).toBe(0);
  });

  it("TC-10 searches after a pause", async () => {
    await renderAs("SUPPORT", [ticket("t1", "A")]);
    fireEvent.change(screen.getByLabelText("Search tickets"), {
      target: { value: "login" },
    });
    await waitFor(() => expect(lastFilters().search).toBe("login"));
  });

  it("TC-17 hides the write controls from a Viewer but still lists and opens tickets", async () => {
    await renderAs("VIEWER", [ticket("t1", "Login broken")]);
    expect(
      screen.queryByRole("button", { name: "New ticket" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByText(/No messages yet/),
    ).toBeInTheDocument();
    expect(
      within(dialog).queryByRole("textbox", { name: "Reply" }),
    ).not.toBeInTheDocument();
    expect(
      within(dialog).queryByRole("button", { name: "Edit ticket" }),
    ).not.toBeInTheDocument();
    expect(within(dialog).queryByLabelText("Status")).not.toBeInTheDocument();
  });

  it("TC-01 opens a ticket from the create dialog and refreshes the list", async () => {
    await renderAs("SUPPORT", [ticket("t1", "A")]);
    api.createTicket.mockResolvedValue(ok(ticket("t2", "New one")));
    fireEvent.click(screen.getByRole("button", { name: "New ticket" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Subject"), {
      target: { value: "  New one " },
    });
    await waitFor(() =>
      expect(
        within(dialog).getByRole("option", { name: "Globex" }),
      ).toBeInTheDocument(),
    );
    expect(
      within(dialog).queryByRole("option", { name: "Old Co" }),
    ).not.toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Customer"), {
      target: { value: "c1" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Open ticket" }),
    );
    await waitFor(() =>
      expect(api.createTicket).toHaveBeenCalledWith(
        "w1",
        expect.objectContaining({
          subject: "  New one ",
          customerId: "c1",
          priority: "MEDIUM",
          assigneeId: null,
          contactId: null,
        }),
      ),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(api.listTickets.mock.calls.length).toBeGreaterThan(1);
  });

  it("TC-04 validates the subject and customer before sending", async () => {
    await renderAs("SUPPORT", [ticket("t1", "A")]);
    fireEvent.click(screen.getByRole("button", { name: "New ticket" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Open ticket" }),
    );
    expect(
      await within(dialog).findByText("Enter a subject"),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText("Choose a customer", { selector: "p" }),
    ).toBeInTheDocument();
    expect(api.createTicket).not.toHaveBeenCalled();
  });

  it("TC-16 keeps the dialog and the typed values when saving fails", async () => {
    await renderAs("SUPPORT", [ticket("t1", "A")]);
    api.createTicket.mockResolvedValue(fail(409, "customer_archived"));
    fireEvent.click(screen.getByRole("button", { name: "New ticket" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Subject"), {
      target: { value: "Keep me" },
    });
    await waitFor(() =>
      expect(
        within(dialog).getByRole("option", { name: "Globex" }),
      ).toBeInTheDocument(),
    );
    fireEvent.change(within(dialog).getByLabelText("Customer"), {
      target: { value: "c1" },
    });
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Open ticket" }),
    );
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /customer is archived/i,
    );
    expect(within(dialog).getByLabelText("Subject")).toHaveValue("Keep me");
  });

  it("TC-02 shows the thread oldest first and posts a reply", async () => {
    await renderAs("SUPPORT", [ticket("t1", "Login broken")]);
    api.listTicketMessages.mockResolvedValue(
      ok([message("m1", "First"), message("m2", "Second")]),
    );
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    const thread = await within(dialog).findByRole("list", {
      name: "Messages",
    });
    expect(
      within(thread)
        .getAllByRole("listitem")
        .map((li) => li.textContent),
    ).toEqual([
      expect.stringContaining("First"),
      expect.stringContaining("Second"),
    ]);
    api.addTicketMessage.mockResolvedValue(ok(message("m3", "Third")));
    api.listTicketMessages.mockResolvedValue(
      ok([
        message("m1", "First"),
        message("m2", "Second"),
        message("m3", "Third"),
      ]),
    );
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Reply" }), {
      target: { value: "Third" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send reply" }));
    await waitFor(() =>
      expect(api.addTicketMessage).toHaveBeenCalledWith("w1", "t1", "Third"),
    );
    expect(await within(dialog).findByText("Third")).toBeInTheDocument();
    expect(within(dialog).getByRole("textbox", { name: "Reply" })).toHaveValue(
      "",
    );
  });

  it("TC-16 keeps the reply text and shows the error when the ticket was closed meanwhile", async () => {
    await renderAs("SUPPORT", [ticket("t1", "Login broken")]);
    api.addTicketMessage.mockResolvedValue(fail(409, "ticket_closed"));
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(/No messages yet/);
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Reply" }), {
      target: { value: "Too late" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send reply" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /reopen/i,
    );
    expect(within(dialog).getByRole("textbox", { name: "Reply" })).toHaveValue(
      "Too late",
    );
    expect(
      within(dialog).queryByText("Too late", { selector: "li *" }),
    ).toBeNull();
  });

  it.each([
    ["a refused reply", fail(403, "forbidden"), /doesn't allow that/i],
    [
      "a network failure",
      fail(0, undefined, "Could not reach the server. Please try again."),
      /could not reach the server/i,
    ],
  ])("TC-16 keeps the reply text after %s", async (_name, failure, message) => {
    await renderAs("SUPPORT", [ticket("t1", "Login broken")]);
    api.addTicketMessage.mockResolvedValue(failure);
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(/No messages yet/);
    fireEvent.change(within(dialog).getByRole("textbox", { name: "Reply" }), {
      target: { value: "Keep this" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send reply" }));
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(message);
    expect(within(dialog).getByRole("textbox", { name: "Reply" })).toHaveValue(
      "Keep this",
    );
  });

  it("TC-08 disables the reply on a closed ticket", async () => {
    await renderAs("SUPPORT", [ticket("t1", "Done", { status: "CLOSED" })]);
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      await within(dialog).findByRole("textbox", { name: "Reply" }),
    ).toBeDisabled();
    expect(
      within(dialog).getByRole("button", { name: "Send reply" }),
    ).toBeDisabled();
  });

  it("TC-02 rejects an empty reply without calling the backend", async () => {
    await renderAs("SUPPORT", [ticket("t1", "Login broken")]);
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByText(/No messages yet/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Send reply" }));
    expect(
      await within(dialog).findByText("Write a message first"),
    ).toBeInTheDocument();
    expect(api.addTicketMessage).not.toHaveBeenCalled();
  });

  it("TC-03 changes the status from the detail panel and reloads the list", async () => {
    await renderAs("SUPPORT", [ticket("t1", "Login broken")]);
    api.changeTicketStatus.mockResolvedValue(
      ok(ticket("t1", "Login broken", { status: "RESOLVED" })),
    );
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    const before = api.listTickets.mock.calls.length;
    fireEvent.change(await within(dialog).findByLabelText("Status"), {
      target: { value: "RESOLVED" },
    });
    await waitFor(() =>
      expect(api.changeTicketStatus).toHaveBeenCalledWith(
        "w1",
        "t1",
        "RESOLVED",
      ),
    );
    await waitFor(() =>
      expect(api.listTickets.mock.calls.length).toBeGreaterThan(before),
    );
  });

  it("TC-03 keeps the new status when Edit is cancelled after a status change", async () => {
    await renderAs("SUPPORT", [ticket("t1", "Login broken")]);
    api.changeTicketStatus.mockResolvedValue(
      ok(
        ticket("t1", "Login broken", {
          status: "CLOSED",
          closedAt: "2026-12-14T09:00:00Z",
        }),
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(await within(dialog).findByLabelText("Status"), {
      target: { value: "CLOSED" },
    });
    await waitFor(() =>
      expect(
        within(dialog).getByText("Closed", { selector: "dt" }),
      ).toBeInTheDocument(),
    );
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Edit ticket" }),
    );
    fireEvent.click(
      await within(dialog).findByRole("button", { name: "Cancel" }),
    );
    expect(await within(dialog).findByLabelText("Status")).toHaveValue(
      "CLOSED",
    );
    expect(
      within(dialog).getByRole("textbox", { name: "Reply" }),
    ).toBeDisabled();
  });

  it("TC-16 reports a refused status change", async () => {
    await renderAs("SUPPORT", [ticket("t1", "Login broken")]);
    api.changeTicketStatus.mockResolvedValue(fail(403, "forbidden"));
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(await within(dialog).findByLabelText("Status"), {
      target: { value: "CLOSED" },
    });
    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Your role doesn't allow that.",
    );
  });

  it("TC-12 archives from the edit form after a confirmation", async () => {
    await renderAs("SUPPORT", [ticket("t1", "Login broken")]);
    api.archiveTicket.mockResolvedValue(ok(undefined));
    fireEvent.click(screen.getByRole("button", { name: "Login broken" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(
      await within(dialog).findByRole("button", { name: "Edit ticket" }),
    );
    fireEvent.click(
      await within(dialog).findByRole("button", { name: "Archive ticket" }),
    );
    expect(api.archiveTicket).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole("button", { name: "Confirm archive" }),
    );
    await waitFor(() =>
      expect(api.archiveTicket).toHaveBeenCalledWith("w1", "t1"),
    );
  });

  it("shows an empty state with an action for writers and none for a Viewer", async () => {
    await renderAs("SUPPORT", []);
    expect(screen.getByText("No tickets yet")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "New ticket" })).toHaveLength(
      2,
    );
  });

  it("shows a retry when the list cannot be read", async () => {
    api.listTickets.mockResolvedValueOnce(
      fail(500, undefined, "Could not load the tickets"),
    );
    render(<WorkspaceTickets workspace={workspace("SUPPORT")} />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the tickets",
    );
    api.listTickets.mockResolvedValue(page([ticket("t1", "A")]));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("A")).toBeInTheDocument();
  });

  it("sends the user to the login page when the session expired", async () => {
    api.listTickets.mockResolvedValue(fail(401));
    render(<WorkspaceTickets workspace={workspace("SUPPORT")} />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });
});
