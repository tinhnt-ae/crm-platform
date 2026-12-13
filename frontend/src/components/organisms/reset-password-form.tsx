"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { AuthForm } from "@/components/molecules/auth-form";
import { confirmPasswordReset } from "@/lib/api/auth";
import { validateNewPassword } from "@/lib/validation";

/** Organism: sets a new password using the `token` query parameter. Needs a Suspense boundary above it. */
export function ResetPasswordForm() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);

  if (done) {
    return (
      <p role="status" className="text-center">
        Password updated.{" "}
        <Link href="/login" className="underline">
          Log in
        </Link>
      </p>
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
