import { ForgotPasswordForm } from "@/components/organisms/auth/forgot-password-form";
import { AuthLayout } from "@/components/templates/auth-layout";

export default function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
