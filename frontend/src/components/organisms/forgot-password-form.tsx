"use client";

import { useState } from "react";

import { Card, CardContent } from "@/components/atoms/card";
import { TextLink } from "@/components/atoms/text-link";
import { AuthForm } from "@/components/molecules/auth-form";
import { requestPasswordReset } from "@/lib/api/auth";
import { validateEmail } from "@/lib/validation";

/** Organism: requests a password reset link and shows a neutral confirmation. */
export function ForgotPasswordForm() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <Card animate className="mx-auto w-full max-w-md">
        <CardContent role="status" className="flex flex-col gap-3 text-center">
          <p>
            If an account exists for that email, a reset link is on its way.
          </p>
          <TextLink href="/login">Back to login</TextLink>
        </CardContent>
      </Card>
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
