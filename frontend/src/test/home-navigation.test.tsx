import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { LoginForm } from "@/components/organisms/auth/login-form";
import { SignedInRedirect } from "@/components/organisms/auth/signed-in-redirect";
import { AppShell } from "@/components/templates/app-shell";
import { tokenStore } from "@/lib/api/token-store";

const nav = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => nav }));

const auth = vi.hoisted(() => ({ login: vi.fn() }));
vi.mock("@/lib/api/auth", () => auth);

beforeEach(() => vi.clearAllMocks());
afterEach(() => tokenStore.clear());

describe("home navigation", () => {
  it("AC-16 a signed-in visitor on a public page is sent to /workspaces", async () => {
    tokenStore.set({ accessToken: "a", refreshToken: "r" });
    render(<SignedInRedirect />);
    await waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/workspaces"),
    );
  });

  it("TC-18 a signed-out visitor stays where they are", async () => {
    render(<SignedInRedirect />);
    await Promise.resolve();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it("AC-16 the brand link goes to the public page by default and to the given home otherwise", () => {
    const { rerender } = render(<AppShell title="CRM Platform">x</AppShell>);
    expect(screen.getByRole("link", { name: /CRM Platform/ })).toHaveAttribute(
      "href",
      "/",
    );
    rerender(
      <AppShell title="CRM Platform" homeHref="/workspaces">
        x
      </AppShell>,
    );
    expect(screen.getByRole("link", { name: /CRM Platform/ })).toHaveAttribute(
      "href",
      "/workspaces",
    );
  });

  it("AC-17 a successful login goes to /workspaces", async () => {
    auth.login.mockResolvedValue({ ok: true });
    render(<LoginForm />);
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "a@b.co" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "secret" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() => expect(nav.push).toHaveBeenCalledWith("/workspaces"));
  });
});
