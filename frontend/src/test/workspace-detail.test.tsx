import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  WorkspaceDetail,
  type WorkspaceSection,
} from "@/components/organisms/workspace/workspace-detail";
import { WorkspaceProvider } from "@/components/organisms/workspace/workspace-provider";
import type { Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
const route = vi.hoisted(() => ({
  params: {} as Record<string, string>,
  pathname: "/workspaces/w1/settings",
}));
vi.mock("next/navigation", () => ({
  useRouter: () => nav,
  useParams: () => route.params,
  usePathname: () => route.pathname,
}));

const api = vi.hoisted(() => ({
  getWorkspace: vi.fn(),
  renameWorkspace: vi.fn(),
  canRename: (role: string) => role === "OWNER" || role === "ADMIN",
}));
vi.mock("@/lib/api/workspaces", () => api);

// The members section has its own tests; here it is replaced by a stub.
vi.mock("@/components/organisms/members/workspace-members", () => ({
  WorkspaceMembers: () => <div data-testid="members" />,
}));

// The API keys section has its own tests; here it is replaced by a stub.
vi.mock("@/components/organisms/workspace/workspace-api-keys", () => ({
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

const detail = (section?: WorkspaceSection) => (
  <WorkspaceProvider>
    <WorkspaceDetail section={section} />
  </WorkspaceProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  route.params = { workspaceId: "w1" };
});

describe("WorkspaceDetail", () => {
  it("TC-04 Owner and Admin can rename and see the new name", async () => {
    for (const role of ["OWNER", "ADMIN"] as const) {
      api.getWorkspace.mockResolvedValue(ok(ws(role)));
      api.renameWorkspace.mockResolvedValue(ok(ws(role, "Renamed")));
      const view = render(detail());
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
      const view = render(detail());
      expect(await screen.findByText("Your role in Acme:")).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Settings" }),
      ).toBeInTheDocument();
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
    render(detail());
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
    render(detail());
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
    render(detail());
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the workspace",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Your role in Acme:")).toBeInTheDocument();

    api.getWorkspace.mockResolvedValueOnce(
      fail(401, "Authentication required"),
    );
    route.params = { workspaceId: "w2" };
    render(detail());
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });

  it("rename validation blocks blank names before any request", async () => {
    api.getWorkspace.mockResolvedValue(ok(ws("OWNER")));
    render(detail());
    fireEvent.change(await screen.findByLabelText("Rename workspace"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save name" }));
    expect(screen.getByText("Enter a workspace name")).toBeInTheDocument();
    expect(api.renameWorkspace).not.toHaveBeenCalled();
  });
});

describe("WorkspaceProvider", () => {
  it("keeps the page while it reads the workspace again on a page change", async () => {
    api.getWorkspace.mockResolvedValue(ok(ws("OWNER")));
    const view = render(detail());
    await screen.findByLabelText("Rename workspace");

    api.getWorkspace.mockResolvedValue(ok(ws("VIEWER")));
    const changed = vi.fn();
    window.addEventListener("crm:workspaces-changed", changed);
    route.pathname = "/workspaces/w1/members";
    view.rerender(detail());
    expect(
      screen.queryByRole("status", { name: "Loading workspace" }),
    ).not.toBeInTheDocument();
    // The role changed meanwhile: the page and the rail follow.
    expect(
      await screen.findByText(/Only Owners and Admins/),
    ).toBeInTheDocument();
    expect(changed).toHaveBeenCalledOnce();
    window.removeEventListener("crm:workspaces-changed", changed);
  });

  it("goes to login or shows not found when that read says so", async () => {
    api.getWorkspace.mockResolvedValue(ok(ws("OWNER")));
    const view = render(detail());
    await screen.findByLabelText("Rename workspace");
    api.getWorkspace.mockResolvedValue(fail(404, "Workspace not found"));
    route.pathname = "/workspaces/w1/leads";
    view.rerender(detail());
    expect(
      await screen.findByRole("heading", { name: "Workspace not found" }),
    ).toBeInTheDocument();
    api.getWorkspace.mockResolvedValue(fail(401, "Authentication required"));
    route.pathname = "/workspaces/w1/orders";
    view.rerender(detail());
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });
});

describe("WorkspaceDetail sections", () => {
  it("shows the members section without the rename form", async () => {
    api.getWorkspace.mockResolvedValue(ok(ws("OWNER")));
    render(detail("members"));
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
      const view = render(detail("settings"));
      await screen.findByText(`Your role in Acme:`);
      const shown = screen.queryByTestId("api-keys") !== null;
      expect(shown).toBe(role === "OWNER" || role === "ADMIN");
      view.unmount();
    }
  });
});
