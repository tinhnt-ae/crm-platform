import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceMembers } from "@/components/organisms/workspace-members";
import type { Member, MemberRole } from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const auth = vi.hoisted(() => ({ currentUser: vi.fn() }));
vi.mock("@/lib/api/auth", () => auth);

const api = vi.hoisted(() => ({
  listMembers: vi.fn(),
  addMember: vi.fn(),
  changeMemberRole: vi.fn(),
  removeMember: vi.fn(),
}));
vi.mock("@/lib/api/members", async (original) => ({
  ...(await original<typeof import("@/lib/api/members")>()),
  ...api,
}));

const ok = <T,>(data: T) => ({ ok: true as const, data });
const fail = (status: number, code: string, message = "server text") => ({
  ok: false as const,
  status,
  code,
  message,
});

const ALL: MemberRole[] = ["OWNER", "ADMIN", "SALES", "SUPPORT", "VIEWER"];
const STAFF: MemberRole[] = ["SALES", "SUPPORT", "VIEWER"];

const member = (
  id: string,
  role: MemberRole,
  permissions: Partial<Member["permissions"]> = {},
): Member => ({
  userId: id,
  email: `${id}@example.com`,
  role,
  joinedAt: "2026-12-13T00:00:00Z",
  permissions: {
    canChangeRole: false,
    canRemove: false,
    assignableRoles: [],
    ...permissions,
  },
});

const workspace = (role: MemberRole): Workspace => ({
  id: "w1",
  name: "Acme",
  role,
  createdAt: "2026-12-13T00:00:00Z",
});

/** What the backend returns to an Owner "me" looking at an Admin and a Sales member. */
const ownerView = () => [
  member("me", "OWNER", {
    canChangeRole: true,
    canRemove: true,
    assignableRoles: ALL,
  }),
  member("ann", "ADMIN", {
    canChangeRole: true,
    canRemove: true,
    assignableRoles: ALL,
  }),
  member("bob", "SALES", {
    canChangeRole: true,
    canRemove: true,
    assignableRoles: ALL,
  }),
];

const renderAs = async (
  role: MemberRole,
  members: Member[],
  onChanged = vi.fn(),
) => {
  api.listMembers.mockResolvedValue(ok(members));
  render(
    <WorkspaceMembers workspace={workspace(role)} onChanged={onChanged} />,
  );
  await screen.findByRole("heading", { name: "Members" });
  await screen.findByText(/people in Acme|person in Acme/);
  return onChanged;
};

/** Opens the add-member dialog and returns its form. */
const openAddForm = () => {
  fireEvent.click(screen.getByRole("button", { name: "Add member" }));
  return screen.getByRole("form", { name: "Add a member" });
};
const submitAdd = () =>
  fireEvent.click(
    within(screen.getByRole("form", { name: "Add a member" })).getByRole(
      "button",
      { name: "Add member" },
    ),
  );

beforeEach(() => {
  vi.clearAllMocks();
  auth.currentUser.mockResolvedValue({ id: "me", email: "me@example.com" });
});

describe("WorkspaceMembers", () => {
  it("TC-01 shows a loading state, then every member with the caller marked", async () => {
    api.listMembers.mockResolvedValue(ok(ownerView()));
    render(
      <WorkspaceMembers workspace={workspace("OWNER")} onChanged={vi.fn()} />,
    );
    expect(
      screen.getByRole("status", { name: "Loading members" }),
    ).toBeInTheDocument();
    expect(await screen.findByText("ann@example.com")).toBeInTheDocument();
    expect(screen.getByText("me@example.com")).toBeInTheDocument();
    expect(screen.getByText("(you)")).toBeInTheDocument();
    expect(screen.getByLabelText("Role for bob@example.com")).toHaveValue(
      "SALES",
    );
  });

  it("AC-13 controls follow the backend permissions: Owner gets everything except removing self", async () => {
    await renderAs("OWNER", ownerView());
    expect(
      screen.getByRole("button", { name: "Remove ann@example.com" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove me@example.com" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText("Role for me@example.com"),
    ).toBeInTheDocument();
    const options = within(
      screen.getByLabelText("Role for bob@example.com"),
    ).getAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual([
      "Owner",
      "Admin",
      "Sales",
      "Support",
      "Viewer",
    ]);
    const add = within(openAddForm());
    expect(add.getAllByRole("option")).toHaveLength(5);
  });

  it("TC-05 Admin gets controls only on the rows the backend allows, and cannot offer Admin or Owner", async () => {
    await renderAs("ADMIN", [
      member("own", "OWNER"),
      member("me", "ADMIN"),
      member("bob", "SALES", {
        canChangeRole: true,
        canRemove: true,
        assignableRoles: STAFF,
      }),
    ]);
    expect(
      screen.queryByLabelText("Role for own@example.com"),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByLabelText("Role for me@example.com"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByLabelText("Role for bob@example.com"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Remove own@example.com" }),
    ).not.toBeInTheDocument();
    const add = within(openAddForm());
    expect(add.getAllByRole("option").map((o) => o.textContent)).toEqual([
      "Sales",
      "Support",
      "Viewer",
    ]);
  });

  it("TC-06 Sales, Support and Viewer see a read-only list and can only leave", async () => {
    for (const role of ["SALES", "SUPPORT", "VIEWER"] as const) {
      await renderAs(role, [member("own", "OWNER"), member("me", role)]);
      expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
      expect(
        screen.queryByRole("form", { name: "Add a member" }),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: /^Remove/ }),
      ).not.toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Leave workspace" }),
      ).toBeInTheDocument();
      cleanup();
    }
  });

  it("TC-03 changing a role calls the backend, reloads the list and tells the parent", async () => {
    const onChanged = await renderAs("OWNER", ownerView());
    api.changeMemberRole.mockResolvedValue(ok(member("bob", "ADMIN")));
    fireEvent.change(screen.getByLabelText("Role for bob@example.com"), {
      target: { value: "ADMIN" },
    });
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(api.changeMemberRole).toHaveBeenCalledWith("w1", "bob", "ADMIN");
    expect(api.listMembers).toHaveBeenCalledTimes(2);
  });

  it("TC-19 a refused role change shows the message and reloads the real state", async () => {
    await renderAs("OWNER", ownerView());
    api.changeMemberRole.mockResolvedValue(fail(409, "last_owner"));
    fireEvent.change(screen.getByLabelText("Role for me@example.com"), {
      target: { value: "VIEWER" },
    });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /at least one Owner/,
    );
    await waitFor(() => expect(api.listMembers).toHaveBeenCalledTimes(2));
  });

  it("removing needs a second click, and Cancel backs out", async () => {
    await renderAs("OWNER", ownerView());
    fireEvent.click(
      screen.getByRole("button", { name: "Remove bob@example.com" }),
    );
    expect(api.removeMember).not.toHaveBeenCalled();
    const confirm = screen.getByRole("group", {
      name: "Confirm removing bob@example.com",
    });
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel" }));
    expect(api.removeMember).not.toHaveBeenCalled();
    fireEvent.click(
      screen.getByRole("button", { name: "Remove bob@example.com" }),
    );
    api.removeMember.mockResolvedValue(ok(undefined));
    fireEvent.click(
      within(
        screen.getByRole("group", { name: "Confirm removing bob@example.com" }),
      ).getByRole("button", { name: "Remove" }),
    );
    await waitFor(() =>
      expect(api.removeMember).toHaveBeenCalledWith("w1", "bob"),
    );
  });

  it("TC-02 adding trims the email, sends the chosen role and clears the field", async () => {
    const onChanged = await renderAs("ADMIN", [member("me", "ADMIN")]);
    api.addMember.mockResolvedValue(ok(member("new", "SUPPORT")));
    openAddForm();
    const email = screen.getByLabelText("Email of an existing user");
    fireEvent.change(email, { target: { value: "  new@example.com " } });
    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "SUPPORT" },
    });
    submitAdd();
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(api.addMember).toHaveBeenCalledWith(
      "w1",
      "new@example.com",
      "SUPPORT",
    );
    await waitFor(() =>
      expect(
        screen.queryByRole("form", { name: "Add a member" }),
      ).not.toBeInTheDocument(),
    );
  });

  it("TC-19 add failures show a plain message and keep what was typed", async () => {
    await renderAs("OWNER", ownerView());
    openAddForm();
    const email = screen.getByLabelText("Email of an existing user");
    for (const [code, status, text] of [
      ["user_not_found", 404, /No account/],
      ["already_member", 409, /already a member/],
    ] as const) {
      api.addMember.mockResolvedValue(fail(status, code));
      fireEvent.change(email, { target: { value: "x@example.com" } });
      submitAdd();
      expect(await screen.findByText(text)).toBeInTheDocument();
      expect(email).toHaveValue("x@example.com");
    }
    api.addMember.mockResolvedValue(fail(403, "forbidden"));
    submitAdd();
    expect(await screen.findByText(/doesn't allow/)).toBeInTheDocument();
  });

  it("TC-16 an invalid email is rejected in the form without calling the backend", async () => {
    await renderAs("OWNER", ownerView());
    openAddForm();
    fireEvent.change(screen.getByLabelText("Email of an existing user"), {
      target: { value: "not-an-email" },
    });
    submitAdd();
    expect(
      await screen.findByText("Enter a valid email address"),
    ).toBeInTheDocument();
    expect(api.addMember).not.toHaveBeenCalled();
  });

  it("TC-04 leaving asks first, then removes you and goes to the workspaces home", async () => {
    await renderAs("SALES", [member("own", "OWNER"), member("me", "SALES")]);
    fireEvent.click(screen.getByRole("button", { name: "Leave workspace" }));
    expect(api.removeMember).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      screen.getByRole("button", { name: "Leave workspace" }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Leave workspace" }));
    api.removeMember.mockResolvedValue(ok(undefined));
    fireEvent.click(screen.getByRole("button", { name: "Yes, leave" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/workspaces"));
    expect(api.removeMember).toHaveBeenCalledWith("w1", "me");
  });

  it("TC-10 the last Owner cannot leave: the message shows and nothing navigates", async () => {
    await renderAs("OWNER", [
      member("me", "OWNER", {
        canChangeRole: true,
        canRemove: true,
        assignableRoles: ALL,
      }),
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Leave workspace" }));
    api.removeMember.mockResolvedValue(fail(409, "last_owner"));
    fireEvent.click(screen.getByRole("button", { name: "Yes, leave" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /at least one Owner/,
    );
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("shows an error with Retry, and a 401 goes to login", async () => {
    api.listMembers.mockResolvedValueOnce(
      fail(500, "internal_error", "Could not load the members"),
    );
    render(
      <WorkspaceMembers workspace={workspace("OWNER")} onChanged={vi.fn()} />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the members",
    );
    api.listMembers.mockResolvedValueOnce(ok(ownerView()));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("ann@example.com")).toBeInTheDocument();

    cleanup();
    api.listMembers.mockResolvedValue(fail(401, "invalid_token"));
    render(
      <WorkspaceMembers workspace={workspace("OWNER")} onChanged={vi.fn()} />,
    );
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });
});
