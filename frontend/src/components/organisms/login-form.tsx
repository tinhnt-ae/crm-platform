"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { AuthForm } from "@/components/molecules/auth-form";
import { login } from "@/lib/api/auth";
import { validateEmail, validateRequired } from "@/lib/validation";

/** Organism: login flow. Redirects to the account page on success. */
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
        if (result.ok) router.push("/account");
        else return result.message;
      }}
      footer={
        <p className="text-sm">
          <Link href="/forgot-password" className="underline">
            Forgot password?
          </Link>{" "}
          ·{" "}
          <Link href="/register" className="underline">
            Create an account
          </Link>
        </p>
      }
    />
  );
}
