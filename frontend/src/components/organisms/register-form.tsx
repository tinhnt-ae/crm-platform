"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";

import { AuthForm } from "@/components/molecules/auth-form";
import { login, register } from "@/lib/api/auth";
import { validateEmail, validateNewPassword } from "@/lib/validation";

/** Organism: registration flow. Logs the new user in and redirects to the account page. */
export function RegisterForm() {
  const router = useRouter();
  return (
    <AuthForm
      title="Create an account"
      submitLabel="Register"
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
          autoComplete: "new-password",
          validate: validateNewPassword,
        },
      ]}
      onSubmit={async ({ email, password }) => {
        const created = await register(email, password);
        if (!created.ok) return created.message;
        const session = await login(email, password);
        if (session.ok) router.push("/account");
        else return session.message;
      }}
      footer={
        <p className="text-sm">
          Already registered?{" "}
          <Link href="/login" className="underline">
            Log in
          </Link>
        </p>
      }
    />
  );
}
