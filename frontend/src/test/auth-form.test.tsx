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
  it("names the page with a heading", () => {
    render(
      <AuthForm
        title="Log in"
        submitLabel="Go"
        fields={fields}
        onSubmit={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("heading", { name: "Log in", level: 1 }),
    ).toBeInTheDocument();
  });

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
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    // Focus moves to the first invalid field and the entered values are kept.
    expect(screen.getByLabelText("Email")).toHaveFocus();
    expect(screen.getByLabelText("Password")).toHaveValue("short");
  });

  it("validates a field on blur and clears the error once valid", () => {
    render(
      <AuthForm
        title="T"
        submitLabel="Go"
        fields={fields}
        onSubmit={vi.fn()}
      />,
    );
    const email = screen.getByLabelText("Email");
    fireEvent.change(email, { target: { value: "nope" } });
    fireEvent.blur(email);
    expect(screen.getByText("Enter a valid email address")).toBeInTheDocument();
    fireEvent.change(email, { target: { value: "a@b.co" } });
    expect(
      screen.queryByText("Enter a valid email address"),
    ).not.toBeInTheDocument();
  });

  it("toggles password visibility with an accessible control", () => {
    render(
      <AuthForm
        title="T"
        submitLabel="Go"
        fields={fields}
        onSubmit={vi.fn()}
      />,
    );
    const password = screen.getByLabelText("Password");
    expect(password).toHaveAttribute("type", "password");
    fireEvent.click(screen.getByRole("button", { name: "Show password" }));
    expect(password).toHaveAttribute("type", "text");
    expect(
      screen.getByRole("button", { name: "Hide password" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("disables the submit button only while the request is in flight", async () => {
    let finish: (message?: string) => void = () => undefined;
    const onSubmit = vi.fn(
      () => new Promise<string | undefined>((resolve) => (finish = resolve)),
    );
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
    const submit = screen.getByRole("button", { name: "Go" });
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await waitFor(() => expect(submit).toBeDisabled());
    expect(submit).toHaveAttribute("aria-busy", "true");
    finish();
    await waitFor(() => expect(submit).toBeEnabled());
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
