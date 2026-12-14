import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { WorkspaceNav } from "@/components/organisms/workspace-nav";
import { AppShell } from "@/components/templates/app-shell";

const route = vi.hoisted(() => ({
  params: {} as Record<string, string>,
  pathname: "/",
}));
vi.mock("next/navigation", () => ({
  useParams: () => route.params,
  usePathname: () => route.pathname,
}));

describe("WorkspaceNav", () => {
  it("links the sections, grouped as in the design, and marks the current one", () => {
    route.params = { workspaceId: "w1" };
    route.pathname = "/workspaces/w1/members";
    render(<WorkspaceNav />);
    expect(screen.getByRole("link", { name: "Customers" })).toHaveAttribute(
      "href",
      "/workspaces/w1/customers",
    );
    expect(screen.getByRole("link", { name: "Leads" })).toHaveAttribute(
      "href",
      "/workspaces/w1/leads",
    );
    expect(screen.getByRole("link", { name: "Contacts" })).toHaveAttribute(
      "href",
      "/workspaces/w1/contacts",
    );
    expect(screen.getByRole("link", { name: "Deals" })).toHaveAttribute(
      "href",
      "/workspaces/w1/deals",
    );
    expect(screen.getByRole("link", { name: "Settings" })).toHaveAttribute(
      "href",
      "/workspaces/w1/settings",
    );
    expect(screen.getByRole("link", { name: "Members" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Customers" })).not.toHaveAttribute(
      "aria-current",
    );
  });

  it("TC-19 labels the Sales, Service and Workspace groups in the designed order", () => {
    route.params = { workspaceId: "w1" };
    route.pathname = "/workspaces/w1/deals";
    render(<WorkspaceNav />);
    const labels = screen
      .getAllByText(/^(Sales|Service|Workspace)$/)
      .map((el) => el.textContent);
    expect(labels).toEqual(["Sales", "Service", "Workspace"]);
    const names = screen.getAllByRole("link").map((el) => el.textContent);
    expect(names).toEqual([
      "Leads",
      "Customers",
      "Contacts",
      "Deals",
      "Orders",
      "Activities",
      "Tickets",
      "Members",
      "Settings",
    ]);
  });

  it("renders nothing outside a workspace", () => {
    route.params = {};
    route.pathname = "/workspaces";
    const { container } = render(<WorkspaceNav />);
    expect(container).toBeEmptyDOMElement();
  });
});

describe("AppShell with a sidebar", () => {
  it("TC-20 keeps the content at max-w-6xl unless the page is wide", () => {
    const { rerender } = render(
      <AppShell title="CRM Platform" sidebar={<nav aria-label="Sections" />}>
        <p>content</p>
      </AppShell>,
    );
    expect(screen.getByRole("main")).toHaveClass("max-w-6xl");
    rerender(
      <AppShell
        wide
        title="CRM Platform"
        sidebar={<nav aria-label="Sections" />}
      >
        <p>content</p>
      </AppShell>,
    );
    expect(screen.getByRole("main")).toHaveClass("max-w-none");
    expect(screen.getByRole("main")).not.toHaveClass("max-w-6xl");
  });

  it("places the section navigation and the content in the page", () => {
    render(
      <AppShell title="CRM Platform" sidebar={<nav aria-label="Sections" />}>
        <p>content</p>
      </AppShell>,
    );
    expect(screen.getByText("content")).toBeInTheDocument();
    expect(
      screen.getAllByRole("navigation", { name: "Sections" }),
    ).toHaveLength(2);
    expect(screen.getByRole("main")).toBeInTheDocument();
  });
});
