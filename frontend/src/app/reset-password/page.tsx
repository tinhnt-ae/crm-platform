import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/organisms/reset-password-form";
import { AppShell } from "@/components/templates/app-shell";

export default function ResetPasswordPage() {
  return (
    <AppShell title="CRM Platform">
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AppShell>
  );
}
