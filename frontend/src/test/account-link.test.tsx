import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AccountLink } from "@/components/organisms/account/account-link";

const api = vi.hoisted(() => ({ currentUser: vi.fn() }));
vi.mock("@/lib/api/auth", () => api);

beforeEach(() => vi.clearAllMocks());

describe("AccountLink", () => {
  it("links to the account page and adds the signed-in email", async () => {
    api.currentUser.mockResolvedValue({ id: "u1", email: "ana@example.com" });
    render(<AccountLink />);
    expect(screen.getByRole("link", { name: "Account" })).toHaveAttribute(
      "href",
      "/account",
    );
    expect(
      await screen.findByRole("link", { name: "Account ana@example.com" }),
    ).toBeInTheDocument();
  });

  it("stays a plain link when the user cannot be loaded", async () => {
    api.currentUser.mockRejectedValue(new Error("offline"));
    render(<AccountLink />);
    await Promise.resolve();
    expect(screen.getByRole("link", { name: "Account" })).toBeInTheDocument();
  });
});
