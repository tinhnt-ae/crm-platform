import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceDetail } from "@/components/organisms/workspace-detail";
import type { Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const route = vi.hoisted(() => ({ params: {} as Record<string, string> }));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  useParams: () => route.params,
}));

const api = vi.hoisted(() => ({
  getWorkspace: vi.fn(),
  renameWorkspace: vi.fn(),
  canRename: (role: string) => role === "OWNER" || role === "ADMIN",
}));
vi.mock("@/lib/api/workspaces", () => api);

// The members section has its own tests; here it is replaced by a stub.
vi.mock("@/components/organisms/workspace-members", () => ({
  WorkspaceMembers: () => <div data-testid="members" />,
}));

// The API keys section has its own tests; here it is replaced by a stub.
vi.mock("@/components/organisms/workspace-api-keys", () => ({
  WorkspaceApiKeys: () => <div data-testid="api-keys" />,
}));

const ws = (role: Workspace["role"], name = "Acme"): Workspace => ({
  id: "w1",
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
  route.params = { workspaceId: "w1" };
});

describe("WorkspaceDetail", () => {
  it("TC-04 Owner and Admin can rename and see the new name", async () => {
    for (const role of ["OWNER", "ADMIN"] as const) {
      api.getWorkspace.mockResolvedValue(ok(ws(role)));
      api.renameWorkspace.mockResolvedValue(ok(ws(role, "Renamed")));
      const view = render(<WorkspaceDetail />);
      const input = await screen.findByLabelText("Rename workspace");
      expect(input).toHaveValue("Acme");
      fireEvent.change(input, { target: { value: " Renamed " } });
      fireEvent.click(screen.getByRole("button", { name: "Save name" }));
      expect(await screen.findByText("Your role in Renamed:")).toBeVisible();
      expect(api.renameWorkspace).toHaveBeenLastCalledWith("w1", "Renamed");
      view.unmount();
    }
  });

  it("TC-05 Sales, Support and Viewer see the role and no rename control", async () => {
    for (const role of ["SALES", "SUPPORT", "VIEWER"] as const) {
      api.getWorkspace.mockResolvedValue(ok(ws(role)));
      const view = render(<WorkspaceDetail />);
      expect(
        await screen.findByRole("heading", { name: "Settings" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Your role in Acme:")).toBeInTheDocument();
      expect(
        screen.queryByLabelText("Rename workspace"),
      ).not.toBeInTheDocument();
      expect(screen.getByText(/Only Owners and Admins/)).toBeInTheDocument();
      view.unmount();
    }
  });

  it("TC-14 a 403 on rename shows the server message and keeps the displayed name", async () => {
    api.getWorkspace.mockResolvedValue(ok(ws("ADMIN")));
    api.renameWorkspace.mockResolvedValue(
      fail(403, "Your role does not allow this action"),
    );
    render(<WorkspaceDetail />);
    fireEvent.change(await screen.findByLabelText("Rename workspace"), {
      target: { value: "Nope" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your role does not allow this action",
    );
    expect(screen.getByText("Your role in Acme:")).toBeInTheDocument();
  });

  it("shows a skeleton first, then a not-found state for a 404 with a way back", async () => {
    api.getWorkspace.mockResolvedValue(fail(404, "Workspace not found"));
    route.params = { workspaceId: "nope" };
    render(<WorkspaceDetail />);
    expect(
      screen.getByRole("status", { name: "Loading workspace" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Workspace not found" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /Back to your workspaces/ }),
    ).toHaveAttribute("href", "/workspaces");
  });

  it("TC-14 shows an error with retry when loading fails, and a 401 goes to login", async () => {
    api.getWorkspace
      .mockResolvedValueOnce(fail(500, "Could not load the workspace"))
      .mockResolvedValueOnce(ok(ws("VIEWER")));
    render(<WorkspaceDetail />);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the workspace",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("heading", { name: "Settings" }),
    ).toBeInTheDocument();

    api.getWorkspace.mockResolvedValueOnce(
      fail(401, "Authentication required"),
    );
    route.params = { workspaceId: "w2" };
    render(<WorkspaceDetail />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });

  it("rename validation blocks blank names before any request", async () => {
    api.getWorkspace.mockResolvedValue(ok(ws("OWNER")));
    render(<WorkspaceDetail />);
    fireEvent.change(await screen.findByLabelText("Rename workspace"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(screen.getByText("Enter a workspace name")).toBeInTheDocument();
    expect(api.renameWorkspace).not.toHaveBeenCalled();
  });
});

describe("WorkspaceDetail sections", () => {
  it("shows the members section without the rename form", async () => {
    api.getWorkspace.mockResolvedValue(ok(ws("OWNER")));
    render(<WorkspaceDetail section="members" />);
    expect(await screen.findByTestId("members")).toBeInTheDocument();
    expect(screen.queryByLabelText("Rename workspace")).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Settings" })).toBeNull();
  });

  it("shows the API keys section in settings to Owner and Admin only", async () => {
    for (const role of [
      "OWNER",
      "ADMIN",
      "SALES",
      "SUPPORT",
      "VIEWER",
    ] as const) {
      api.getWorkspace.mockResolvedValue(ok(ws(role)));
      const view = render(<WorkspaceDetail section="settings" />);
      await screen.findByText(`Your role in Acme:`);
      const shown = screen.queryByTestId("api-keys") !== null;
      expect(shown).toBe(role === "OWNER" || role === "ADMIN");
      view.unmount();
    }
  });
});
