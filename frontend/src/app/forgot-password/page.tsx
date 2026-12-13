import { ForgotPasswordForm } from "@/components/organisms/forgot-password-form";
import { AuthLayout } from "@/components/templates/auth-layout";

export default function ForgotPasswordPage() {
  return (
    <AuthLayout>
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
