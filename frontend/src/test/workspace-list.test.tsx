import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceList } from "@/components/organisms/workspace/workspace-list";
import { WORKSPACES_CHANGED } from "@/lib/api/workspace-events";
import type { Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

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

beforeEach(() => vi.clearAllMocks());

describe("WorkspaceList", () => {
  it("AC-15 shows a loading state, then each workspace as a link with the role", async () => {
    api.listWorkspaces.mockResolvedValue(
      ok([ws("w1", "Acme", "OWNER"), ws("w2", "Globex", "VIEWER")]),
    );
    render(<WorkspaceList />);
    expect(
      screen.getByRole("status", { name: "Loading workspaces" }),
    ).toBeInTheDocument();
    const acme = await screen.findByRole("link", { name: /Acme/ });
    expect(acme).toHaveAttribute("href", "/workspaces/w1");
    expect(acme).toHaveTextContent("Owner");
    expect(screen.getByRole("link", { name: /Globex/ })).toHaveTextContent(
      "Viewer",
    );
  });

  it("AC-15 creating adds the workspace to the list without a reload and tells the switcher", async () => {
    api.listWorkspaces.mockResolvedValue(ok([ws("w1", "Acme", "OWNER")]));
    api.createWorkspace.mockResolvedValue(ok(ws("w3", "New one", "OWNER")));
    const heard = vi.fn();
    window.addEventListener(WORKSPACES_CHANGED, heard);
    render(<WorkspaceList />);
    await screen.findByRole("link", { name: /Acme/ });
    fireEvent.change(screen.getByLabelText("Workspace name"), {
      target: { value: "  New one " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Create workspace" }));
    expect(
      await screen.findByRole("link", { name: /New one/ }),
    ).toHaveAttribute("href", "/workspaces/w3");
    expect(api.createWorkspace).toHaveBeenCalledWith("New one");
    expect(heard).toHaveBeenCalledTimes(1);
    window.removeEventListener(WORKSPACES_CHANGED, heard);
  });

  it("AC-15 shows a create prompt in place when there are no workspaces", async () => {
    api.listWorkspaces.mockResolvedValue(ok([]));
    render(<WorkspaceList />);
    expect(
      await screen.findByRole("heading", {
        name: "Create your first workspace",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Workspace name")).toBeInTheDocument();
    expect(nav.replace).not.toHaveBeenCalled();
    expect(nav.push).not.toHaveBeenCalled();
  });

  it("rejects a blank name in the form, and shows a server failure", async () => {
    api.listWorkspaces.mockResolvedValue(ok([]));
    api.createWorkspace.mockResolvedValue(
      fail(500, "Could not create the workspace"),
    );
    render(<WorkspaceList />);
    const button = await screen.findByRole("button", {
      name: "Create workspace",
    });
    fireEvent.click(button);
    expect(
      await screen.findByText("Enter a workspace name"),
    ).toBeInTheDocument();
    expect(api.createWorkspace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Workspace name"), {
      target: { value: "X" },
    });
    fireEvent.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not create the workspace",
    );
  });

  it("shows an error with Retry, and a 401 goes to login", async () => {
    api.listWorkspaces.mockResolvedValueOnce(
      fail(500, "Could not load workspaces"),
    );
    render(<WorkspaceList />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load workspaces",
    );
    api.listWorkspaces.mockResolvedValueOnce(ok([ws("w1", "Acme", "OWNER")]));
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("link", { name: /Acme/ }),
    ).toBeInTheDocument();

    api.listWorkspaces.mockResolvedValue(fail(401, "x"));
    render(<WorkspaceList />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });
});
