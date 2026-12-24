import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceSwitcher } from "@/components/organisms/workspace/workspace-switcher";
import { notifyWorkspacesChanged } from "@/lib/api/workspace-events";
import type { Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const route = vi.hoisted(() => ({ params: {} as Record<string, string> }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  useParams: () => route.params,
}));

const api = vi.hoisted(() => ({
  listWorkspaces: vi.fn(),
  createWorkspace: vi.fn(),
}));
vi.mock("@/lib/api/workspaces", () => api);

const ws = (id: string, name: string, role: Workspace["role"]): Workspace => ({
  id,
  name,
  role,
  createdAt: "2026-12-13T00:00:00Z",
});
const ok = <T,>(data: T) => ({ ok: true as const, data });
const fail = (status: number, message: string) => ({
  ok: false as const,
  status,
  message,
});

beforeEach(() => {
  vi.clearAllMocks();
  route.params = {};
});

describe("WorkspaceSwitcher", () => {
  it("TC-01 lists the user's workspaces with their roles and switches by navigating", async () => {
    api.listWorkspaces.mockResolvedValue(
      ok([ws("w1", "Acme", "OWNER"), ws("w2", "Beta", "VIEWER")]),
    );
    route.params = { workspaceId: "w1" };
    render(<WorkspaceSwitcher />);
    const trigger = await screen.findByRole("button", { name: /Acme/ });
    fireEvent.click(trigger);
    const list = screen.getByRole("list", { name: "Your workspaces" });
    expect(within(list).getByText("owner")).toBeInTheDocument();
    expect(within(list).getByText("viewer")).toBeInTheDocument();
    expect(within(list).getByRole("button", { name: /Acme/ })).toHaveAttribute(
      "aria-current",
      "true",
    );
    fireEvent.click(within(list).getByRole("button", { name: /Beta/ }));
    expect(nav.push).toHaveBeenCalledWith("/workspaces/w2");
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });

  it("TC-15 shows a create prompt without redirecting when the user has no workspace", async () => {
    api.listWorkspaces.mockResolvedValue(ok([]));
    api.createWorkspace.mockResolvedValue(ok(ws("w9", "First", "OWNER")));
    render(<WorkspaceSwitcher />);
    fireEvent.click(
      await screen.findByRole("button", { name: /Create a workspace/ }),
    );
    expect(nav.replace).not.toHaveBeenCalled();
    expect(screen.getByText(/don't have a workspace yet/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Workspace name"), {
      target: { value: "  First  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith("/workspaces/w9"),
    );
    expect(api.createWorkspace).toHaveBeenCalledWith("First");
  });

  it("TC-01 creating from the list adds the workspace and selects it", async () => {
    api.listWorkspaces.mockResolvedValue(ok([ws("w1", "Acme", "OWNER")]));
    api.createWorkspace.mockResolvedValue(ok(ws("w2", "Second", "OWNER")));
    route.params = { workspaceId: "w1" };
    render(<WorkspaceSwitcher />);
    fireEvent.click(await screen.findByRole("button", { name: /Acme/ }));
    fireEvent.click(screen.getByRole("button", { name: /New workspace/ }));
    fireEvent.change(screen.getByLabelText("Workspace name"), {
      target: { value: "Second" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
    await waitFor(() =>
      expect(nav.push).toHaveBeenCalledWith("/workspaces/w2"),
    );
  });

  it("TC-14 blocks an invalid name on the client and shows a server validation message", async () => {
    api.listWorkspaces.mockResolvedValue(ok([]));
    api.createWorkspace.mockResolvedValue(fail(400, "name must not be blank"));
    render(<WorkspaceSwitcher />);
    fireEvent.click(
      await screen.findByRole("button", { name: /Create a workspace/ }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
    expect(screen.getByText("Enter a workspace name")).toBeInTheDocument();
    expect(api.createWorkspace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Workspace name"), {
      target: { value: "x" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "name must not be blank",
    );
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("TC-14 shows an error with a working retry when the list fails", async () => {
    api.listWorkspaces
      .mockResolvedValueOnce(fail(500, "Could not load workspaces"))
      .mockResolvedValueOnce(ok([ws("w1", "Acme", "OWNER")]));
    route.params = { workspaceId: "w1" };
    render(<WorkspaceSwitcher />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't load workspaces",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("button", { name: /Acme/ }),
    ).toBeInTheDocument();
  });

  it("shows a loading placeholder first and sends a 401 to the login page", async () => {
    api.listWorkspaces.mockResolvedValue(fail(401, "Authentication required"));
    render(<WorkspaceSwitcher />);
    expect(
      screen.getByRole("status", { name: "Loading workspaces" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });

  it("refreshes the list when a workspace is renamed elsewhere", async () => {
    route.params = { workspaceId: "w1" };
    api.listWorkspaces
      .mockResolvedValueOnce(ok([ws("w1", "Old name", "OWNER")]))
      .mockResolvedValueOnce(ok([ws("w1", "New name", "OWNER")]));
    render(<WorkspaceSwitcher />);
    expect(
      await screen.findByRole("button", { name: /Old name/ }),
    ).toBeInTheDocument();
    notifyWorkspacesChanged();
    expect(
      await screen.findByRole("button", { name: /New name/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("status", { name: "Loading workspaces" }),
    ).not.toBeInTheDocument();
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    api.listWorkspaces.mockResolvedValue(ok([ws("w1", "Acme", "OWNER")]));
    route.params = { workspaceId: "w1" };
    render(<WorkspaceSwitcher />);
    const trigger = await screen.findByRole("button", { name: /Acme/ });
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    fireEvent.keyDown(screen.getByRole("list"), { key: "Escape" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
    // The panel stays in the page to animate out, but nobody can reach it.
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /New workspace/ }),
    ).not.toBeInTheDocument();
  });

  it("TC-16 another user's workspaces are never shown after the user changes", async () => {
    api.listWorkspaces.mockResolvedValueOnce(
      ok([ws("a1", "Alice-only", "OWNER")]),
    );
    route.params = { workspaceId: "a1" };
    const first = render(<WorkspaceSwitcher />);
    expect(
      await screen.findByRole("button", { name: /Alice-only/ }),
    ).toBeInTheDocument();
    first.unmount();

    api.listWorkspaces.mockResolvedValueOnce(
      ok([ws("b1", "Bob-only", "ADMIN")]),
    );
    route.params = { workspaceId: "b1" };
    render(<WorkspaceSwitcher />);
    fireEvent.click(await screen.findByRole("button", { name: /Bob-only/ }));
    expect(screen.queryByText(/Alice-only/)).not.toBeInTheDocument();
    expect(api.listWorkspaces).toHaveBeenCalledTimes(2);
  });
});
