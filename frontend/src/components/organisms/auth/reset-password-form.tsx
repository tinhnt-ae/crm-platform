"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { Card, CardContent } from "@/components/atoms/card";
import { TextLink } from "@/components/atoms/text-link";
import { AuthForm } from "@/components/molecules/auth-form";
import { confirmPasswordReset } from "@/lib/api/auth";
import { validateNewPassword } from "@/lib/validation";

/** Organism: sets a new password using the `token` query parameter. Needs a Suspense boundary above it. */
export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <Card animate className="w-full">
        <CardContent role="status" className="flex flex-col items-start gap-3">
          <p>Password updated.</p>
          <TextLink href="/login">Log in</TextLink>
        </CardContent>
      </Card>
    );
  }
  return (
    <AuthForm
      title="Choose a new password"
      submitLabel="Update password"
      fields={[
        {
          name: "newPassword",
          label: "New password",
          type: "password",
          autoComplete: "new-password",
          validate: validateNewPassword,
        },
      ]}
      onSubmit={async ({ newPassword }) => {
        const result = await confirmPasswordReset(token, newPassword);
        if (result.ok) setDone(true);
        else return result.message;
      }}
    />
  );
}
