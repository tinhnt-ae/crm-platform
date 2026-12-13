import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AuthForm } from "@/components/molecules/auth-form";
import { validateEmail, validateNewPassword } from "@/lib/validation";

const fields = [
  {
    name: "email",
    label: "Email",
    type: "email" as const,
    autoComplete: "email",
    validate: validateEmail,
  },
  {
    name: "password",
    label: "Password",
    type: "password" as const,
    autoComplete: "new-password",
    validate: validateNewPassword,
  },
];

describe("AuthForm", () => {
  it("blocks submit and shows errors for invalid input", async () => {
    const onSubmit = vi.fn();
    render(
      <AuthForm
        title="T"
        submitLabel="Go"
        fields={fields}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "nope" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "short" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getAllByRole("alert")).toHaveLength(2);
  });

  it("submits valid values and shows a server error", async () => {
    const onSubmit = vi.fn().mockResolvedValue("Invalid email or password");
    render(
      <AuthForm
        title="T"
        submitLabel="Go"
        fields={fields}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "a@b.co" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct-horse-battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        email: "a@b.co",
        password: "correct-horse-battery",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Invalid email or password",
    );
  });
});

describe("AuthForm network failure", () => {
  it("shows a message when the submit handler throws", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("network"));
    render(
      <AuthForm
        title="T"
        submitLabel="Go"
        fields={fields}
        onSubmit={onSubmit}
      />,
    );
    fireEvent.change(screen.getByLabelText("Email"), {
      target: { value: "a@b.co" },
    });
    fireEvent.change(screen.getByLabelText("Password"), {
      target: { value: "correct-horse-battery" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Go" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not reach the server",
    );
  });
});
