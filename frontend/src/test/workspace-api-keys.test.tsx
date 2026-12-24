import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { WorkspaceApiKeys } from "@/components/organisms/workspace/workspace-api-keys";
import type { ApiKey } from "@/lib/api/api-keys";
import type { Workspace } from "@/lib/api/workspaces";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const api = vi.hoisted(() => ({
  listApiKeys: vi.fn(),
  createApiKey: vi.fn(),
  revokeApiKey: vi.fn(),
}));
vi.mock("@/lib/api/api-keys", async (original) => ({
  ...(await original<typeof import("@/lib/api/api-keys")>()),
  ...api,
}));

const ok = <T,>(data: T) => ({ ok: true as const, data });
const fail = (status: number, message = "server text") => ({
  ok: false as const,
  status,
  message,
});

const workspace: Workspace = {
  id: "w1",
  name: "Acme",
  role: "OWNER",
  createdAt: "2026-12-13T00:00:00Z",
};

const key = (id: string, extra: Partial<ApiKey> = {}): ApiKey => ({
  id,
  name: `Key ${id}`,
  role: "SALES",
  prefix: "crm_AbCd1234",
  createdAt: "2026-12-13T00:00:00Z",
  lastUsedAt: null,
  revokedAt: null,
  ...extra,
});

const SECRET = "crm_AbCd1234-the-rest-of-a-very-secret-value";

beforeEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("WorkspaceApiKeys", () => {
  it("shows skeletons while loading, then the keys without any secret", async () => {
    let resolve: (value: unknown) => void = () => {};
    api.listApiKeys.mockReturnValue(new Promise((r) => (resolve = r)));
    render(<WorkspaceApiKeys workspace={workspace} />);
    expect(
      screen.getByRole("status", { name: "Loading API keys" }),
    ).toBeTruthy();

    resolve(
      ok([
        key("a", { lastUsedAt: "2026-12-20T10:00:00Z" }),
        key("b", { revokedAt: "2026-12-21T00:00:00Z", role: "VIEWER" }),
      ]),
    );
    const rows = await screen.findAllByRole("row");
    expect(rows).toHaveLength(3);
    const active = within(rows[1]);
    expect(active.getByText("Key a")).toBeTruthy();
    expect(active.getByText("Sales")).toBeTruthy();
    expect(active.getByText("crm_AbCd1234…")).toBeTruthy();
    expect(active.getByText("Active")).toBeTruthy();
    expect(active.getByText("Dec 20, 2026")).toBeTruthy();
    const revoked = within(rows[2]);
    expect(revoked.getByText("Revoked")).toBeTruthy();
    expect(revoked.getByText("Never")).toBeTruthy();
    expect(revoked.queryByRole("button", { name: /Revoke/ })).toBeNull();
  });

  it("shows an empty state", async () => {
    api.listApiKeys.mockResolvedValue(ok([]));
    render(<WorkspaceApiKeys workspace={workspace} />);
    expect(await screen.findByText(/No API keys yet/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Create key" })).toBeTruthy();
  });

  it("shows an error with a retry that reloads", async () => {
    api.listApiKeys
      .mockResolvedValueOnce(fail(500, "Could not load the API keys"))
      .mockResolvedValueOnce(ok([key("a")]));
    render(<WorkspaceApiKeys workspace={workspace} />);
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Could not load the API keys",
    );
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText("Key a")).toBeTruthy();
  });

  it("sends a 401 to the login page", async () => {
    api.listApiKeys.mockResolvedValue(fail(401));
    render(<WorkspaceApiKeys workspace={workspace} />);
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("/login"));
  });

  it("creates a key, shows the secret once and copies it", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    api.listApiKeys
      .mockResolvedValueOnce(ok([]))
      .mockResolvedValueOnce(ok([key("new")]));
    api.createApiKey.mockResolvedValue(
      ok({
        id: "new",
        name: "Studio",
        role: "SALES",
        prefix: "crm_AbCd1234",
        createdAt: "2026-12-22T00:00:00Z",
        key: SECRET,
      }),
    );
    render(<WorkspaceApiKeys workspace={workspace} />);
    fireEvent.click(await screen.findByRole("button", { name: "Create key" }));

    const dialog = await screen.findByRole("dialog", {
      name: "Create an API key",
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create key" }));
    expect(await within(dialog).findByText(/Give the key a name/)).toBeTruthy();
    expect(api.createApiKey).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: " Studio " },
    });
    fireEvent.change(within(dialog).getByLabelText("Role"), {
      target: { value: "SUPPORT" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create key" }));

    const shown = await screen.findByRole("dialog", {
      name: "Copy your new key",
    });
    expect(api.createApiKey).toHaveBeenCalledWith("w1", "Studio", "SUPPORT");
    expect(
      (within(shown).getByLabelText("Studio") as HTMLInputElement).value,
    ).toBe(SECRET);
    fireEvent.click(within(shown).getByRole("button", { name: "Copy" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(SECRET));
    expect(
      await within(shown).findByText("Key copied to the clipboard."),
    ).toBeTruthy();

    fireEvent.click(within(shown).getByRole("button", { name: "Done" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("Key new")).toBeTruthy();
    expect(document.body.textContent).not.toContain(SECRET);
  });

  it("shows a create failure inside the dialog", async () => {
    api.listApiKeys.mockResolvedValue(ok([]));
    api.createApiKey.mockResolvedValue(fail(403));
    render(<WorkspaceApiKeys workspace={workspace} />);
    fireEvent.click(await screen.findByRole("button", { name: "Create key" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Name"), {
      target: { value: "Studio" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create key" }));
    expect((await within(dialog).findByRole("alert")).textContent).toBe(
      "Only Owners and Admins manage API keys.",
    );
  });

  it("revokes a key after confirmation", async () => {
    api.listApiKeys
      .mockResolvedValueOnce(ok([key("a")]))
      .mockResolvedValueOnce(
        ok([key("a", { revokedAt: "2026-12-22T00:00:00Z" })]),
      );
    api.revokeApiKey.mockResolvedValue(ok(undefined));
    render(<WorkspaceApiKeys workspace={workspace} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Revoke Key a" }),
    );
    const confirm = screen.getByRole("group", {
      name: "Confirm revoking Key a",
    });
    expect(api.revokeApiKey).not.toHaveBeenCalled();
    fireEvent.click(within(confirm).getByRole("button", { name: "Revoke" }));

    await waitFor(() =>
      expect(api.revokeApiKey).toHaveBeenCalledWith("w1", "a"),
    );
    expect(await screen.findByText("Revoked")).toBeTruthy();
  });

  it("cancelling a revoke does nothing", async () => {
    api.listApiKeys.mockResolvedValue(ok([key("a")]));
    render(<WorkspaceApiKeys workspace={workspace} />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Revoke Key a" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.getByRole("button", { name: "Revoke Key a" })).toBeTruthy();
    expect(api.revokeApiKey).not.toHaveBeenCalled();
  });
});
