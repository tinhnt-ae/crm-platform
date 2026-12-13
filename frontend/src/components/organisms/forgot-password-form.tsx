"use client";

import Link from "next/link";
import { useState } from "react";

import { AuthForm } from "@/components/molecules/auth-form";
import { requestPasswordReset } from "@/lib/api/auth";
import { validateEmail } from "@/lib/validation";

/** Organism: requests a password reset link and shows a neutral confirmation. */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <p role="status" className="text-center">
        If an account exists for that email, a reset link is on its way.{" "}
        <Link href="/login" className="underline">
          Back to login
        </Link>
      </p>
    );
  }
  return (
    <AuthForm
      title="Reset your password"
      submitLabel="Send reset link"
      fields={[
        {
          name: "email",
          label: "Email",
          type: "email",
          autoComplete: "email",
          validate: validateEmail,
        },
      ]}
      onSubmit={async ({ email }) => {
        const result = await requestPasswordReset(email);
        if (result.ok) setSent(true);
        else return result.message;
      }}
    />
  );
}
