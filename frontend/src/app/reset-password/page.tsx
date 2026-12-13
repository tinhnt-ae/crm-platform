import { Suspense } from "react";

import { ResetPasswordForm } from "@/components/organisms/reset-password-form";
import { AuthLayout } from "@/components/templates/auth-layout";

export default function ResetPasswordPage() {
  return (
    <AuthLayout>
      <Suspense>
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}
