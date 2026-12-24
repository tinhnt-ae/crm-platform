import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Avatar } from "@/components/atoms/avatar";
import { Assignee } from "@/components/molecules/assignee";
import { FormField } from "@/components/molecules/form-field";
import { RecordListPages } from "@/components/molecules/record-list";
import { hueOf, initialsOf } from "@/lib/avatar";

describe("initialsOf", () => {
  it.each([
    ["Ana Pereira", "AP"],
    ["Nguyễn Văn Ánh", "NÁ"],
    ["Bell & Sons", "BS"],
    ["globex", "G"],
    ["sam.lee@acme.test", "SL"],
    ["demo@acme.test", "D"],
    ["李 小龙", "李小"],
    ["   ", "?"],
    ["&", "?"],
  ])("takes %s as %s", (name, initials) => {
    expect(initialsOf(name)).toBe(initials);
  });
});

describe("Avatar", () => {
  it("gives the same name the same colour, however it is typed", () => {
    expect(hueOf(" Ana Pereira ")).toBe(hueOf("ana pereira"));
  });

  it("is hidden from screen readers and draws no letter without a name", () => {
    const { container } = render(<Avatar />);
    const avatar = container.querySelector("[data-slot=avatar]");
    expect(avatar).toHaveAttribute("aria-hidden", "true");
    expect(avatar).toBeEmptyDOMElement();
  });
});

describe("Assignee", () => {
  it("still says who it is, or that nobody is assigned", () => {
    const { rerender } = render(<Assignee email="sam.lee@acme.test" />);
    expect(screen.getByText("sam.lee@acme.test")).toBeInTheDocument();
    rerender(<Assignee />);
    expect(screen.getByText("Unassigned")).toBeInTheDocument();
  });
});

describe("FormField", () => {
  it("says that a field is required without changing its name", () => {
    render(<FormField id="name" label="Name" required />);
    expect(screen.getByRole("textbox", { name: "Name" })).toBeRequired();
  });
});

describe("RecordListPages", () => {
  const pages = (total: number) => (
    <RecordListPages
      label="Order pages"
      page={0}
      pageSize={20}
      count={Math.min(total, 20)}
      total={total}
      onPage={() => {}}
    />
  );

  it("has buttons only when there is more than one page", () => {
    const { rerender } = render(pages(8));
    expect(screen.getByText("1-8 of 8")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    rerender(pages(45));
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Next" })).toBeEnabled();
  });
});
