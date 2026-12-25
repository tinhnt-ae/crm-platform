import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { searchIn } from "./customer-picker";
import { WorkspaceActivities } from "@/components/organisms/activities/workspace-activities";
import type { Activity, ActivityPage } from "@/lib/api/activities";
import type { Role, Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const api = vi.hoisted(() => ({
  listActivities: vi.fn(),
  createActivity: vi.fn(),
  updateActivity: vi.fn(),
  setActivityCompleted: vi.fn(),
  archiveActivity: vi.fn(),
}));
vi.mock("@/lib/api/activities", async (original) => ({
  ...(await original<typeof import("@/lib/api/activities")>()),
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

const activity = (
  id: string,
  title: string,
  extra: Partial<Activity> = {},
): Activity => ({
  id,
  workspaceId: "w1",
  type: "TASK",
  title,
  relatedName: "Omar Haddad",
  completed: false,
  overdue: false,
  createdAt: "2026-12-14T00:00:00Z",
  updatedAt: "2026-12-14T00:00:00Z",
  ...extra,
});

const page = (items: Activity[]): ActivityPage => ({
  items,
  page: 0,
  size: 100,
  total: items.length,
  counts: { task: items.length, call: 2, meeting: 1, note: 0, all: 3 },
});

const workspace = (role: Role): Workspace => ({
  id: "w1",
  name: "Acme",
  role,
  createdAt: "2026-12-13T00:00:00Z",
});

const renderAs = async (
  role: Role,
  open: Activity[] = [activity("a1", "Send contract")],
  done: Activity[] = [],
) => {
  api.listActivities.mockImplementation(
    async (_w: string, q: { status: string }) =>
      ok(page(q.status === "OPEN" ? open : done)),
  );
  render(<WorkspaceActivities workspace={workspace(role)} />);
  await screen.findByRole("group", { name: "Activity type" });
};

beforeEach(() => {
  vi.clearAllMocks();
  members.listMembers.mockResolvedValue(
    ok([{ userId: "u1", email: "hana@acme.test", role: "OWNER" }]),
  );
  contacts.searchCustomerChoices.mockImplementation(
    searchIn([{ id: "c1", name: "Larsson Home", archived: false }]),
  );
  api.setActivityCompleted.mockResolvedValue(ok({}));
});

describe("WorkspaceActivities", () => {
  it("TC-05 shows a loading state, then the tabs with counts and the open tasks", async () => {
    api.listActivities.mockImplementation(
      async (_w: string, q: { status: string }) =>
        ok(page(q.status === "OPEN" ? [activity("a1", "Send contract")] : [])),
    );
    render(<WorkspaceActivities workspace={workspace("SALES")} />);
    expect(
      screen.getByRole("status", { name: "Loading activities" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("Send contract")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Calls/ })).toHaveTextContent(
      "2",
    );
    expect(screen.getByText("No due date")).toBeInTheDocument();
  });

  it("TC-06 groups overdue and today separately and lists completed ones", async () => {
    const soon = new Date();
    soon.setHours(23, 0, 0, 0);
    await renderAs(
      "SALES",
      [
        activity("a1", "Late one", {
          dueAt: "2026-12-01T09:00:00Z",
          overdue: true,
        }),
        activity("a2", "Due today", { dueAt: soon.toISOString() }),
      ],
      [activity("a3", "Done one", { completed: true })],
    );
    expect(await screen.findByText("Overdue")).toBeInTheDocument();
    expect(screen.getByText("Today")).toBeInTheDocument();
    expect(screen.getByText("Recently completed")).toBeInTheDocument();
    expect(screen.getByText("Done one")).toBeInTheDocument();
  });

  it("TC-07 completes a task from its checkbox and reads the list again", async () => {
    await renderAs("SALES");
    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Complete Send contract" }),
    );
    await waitFor(() =>
      expect(api.setActivityCompleted).toHaveBeenCalledWith("w1", "a1", true),
    );
    await waitFor(() =>
      expect(api.listActivities.mock.calls.length).toBeGreaterThan(2),
    );
  });

  it("TC-08 reports a refused completion and keeps the list", async () => {
    api.setActivityCompleted.mockResolvedValue(fail(403));
    await renderAs("SALES");
    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Complete Send contract" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your role doesn't allow that.",
    );
    expect(screen.getByText("Send contract")).toBeInTheDocument();
  });

  it("TC-09 hides write controls from a viewer", async () => {
    await renderAs("VIEWER");
    expect(await screen.findByText("Send contract")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Log activity" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("checkbox", { name: "Complete Send contract" }),
    ).toBeDisabled();
  });

  it("TC-10 logs an activity from the dialog after validating the title", async () => {
    api.createActivity.mockResolvedValue(ok({ id: "new", type: "TASK" }));
    await renderAs("SALES");
    fireEvent.click(
      await screen.findByRole("button", { name: "Log activity" }),
    );
    const form = await screen.findByRole("form", { name: "Log an activity" });
    fireEvent.submit(form);
    expect(await screen.findByText("Enter a title")).toBeInTheDocument();
    expect(api.createActivity).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Title"), {
      target: { value: "Call Linh" },
    });
    fireEvent.submit(form);
    await waitFor(() => expect(api.createActivity).toHaveBeenCalled());
    const [workspaceId, body] = api.createActivity.mock.calls[0];
    expect(workspaceId).toBe("w1");
    expect(body).toMatchObject({
      type: "TASK",
      title: "Call Linh",
      dueAt: null,
    });
  });

  it("TC-11 shows the empty state when there is nothing to list", async () => {
    await renderAs("SALES", [], []);
    expect(await screen.findByText(/No tasks yet/)).toBeInTheDocument();
  });

  it("opens an activity from its title, marks its row and leaves the checkbox alone", async () => {
    await renderAs("SALES");
    fireEvent.click(
      await screen.findByRole("button", { name: /^Send contract/ }),
    );
    const dialog = await screen.findByRole("dialog", { name: "Edit task" });
    expect(within(dialog).getByLabelText("Title")).toHaveValue("Send contract");
    expect(screen.getByText("Send contract").closest("li")).toHaveAttribute(
      "data-selected",
      "true",
    );
    expect(api.setActivityCompleted).not.toHaveBeenCalled();
  });

  it("says when no activity matches the chosen assignee", async () => {
    await renderAs("SALES", [], []);
    fireEvent.change(screen.getByLabelText("Assignee"), {
      target: { value: "unassigned" },
    });
    expect(await screen.findByText("No matching tasks")).toBeInTheDocument();
  });

  it("TC-12 shows a retry when loading fails", async () => {
    api.listActivities.mockResolvedValue(fail(500, undefined, "Boom"));
    render(<WorkspaceActivities workspace={workspace("SALES")} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("Boom");
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
  });
});
