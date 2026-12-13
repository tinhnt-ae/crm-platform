import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FormField } from "@/components/molecules/form-field";
import { AppShell } from "@/components/templates/app-shell";

describe("AppShell", () => {
  it("renders the title and its children", () => {
    render(
      <AppShell title="CRM Platform">
        <p>content</p>
      </AppShell>,
    );
    expect(
      screen.getByRole("heading", { name: "CRM Platform" }),
    ).toBeInTheDocument();
    expect(screen.getByText("content")).toBeInTheDocument();
  });
});

describe("FormField", () => {
  it("links the label to the input and shows an error", () => {
    render(<FormField id="email" label="Email" error="Required" />);
    expect(screen.getByLabelText("Email")).toBeInvalid();
    expect(screen.getByText("Required")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAccessibleDescription(
      "Required",
    );
  });
});
