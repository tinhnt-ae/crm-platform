"use client";

import { useRouter } from "next/navigation";

import { TextLink } from "@/components/atoms/text-link";
import { AuthForm } from "@/components/molecules/auth-form";
import { login } from "@/lib/api/auth";
import { validateEmail, validateRequired } from "@/lib/validation";

/** Organism: login flow. Redirects to the workspaces home on success. */
export function LoginForm() {
  const router = useRouter();
  return (
    <AuthForm
      title="Log in"
      submitLabel="Log in"
      fields={[
        {
          name: "email",
          label: "Email",
          type: "email",
          autoComplete: "email",
          validate: validateEmail,
        },
        {
          name: "password",
          label: "Password",
          type: "password",
          autoComplete: "current-password",
          validate: validateRequired("Enter your password"),
        },
      ]}
      onSubmit={async ({ email, password }) => {
        const result = await login(email, password);
        if (result.ok) router.push("/workspaces");
        else return result.message;
      }}
      footer={
        <p className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pt-2 text-sm">
          <TextLink href="/forgot-password">Forgot password?</TextLink>
          <TextLink href="/register">Create an account</TextLink>
        </p>
      }
    />
  );
}
