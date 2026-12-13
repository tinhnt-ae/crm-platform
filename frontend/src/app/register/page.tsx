import { RegisterForm } from "@/components/organisms/register-form";
import { AuthLayout } from "@/components/templates/auth-layout";

export default function RegisterPage() {
  return (
    <AuthLayout>
      <RegisterForm />
    </AuthLayout>
  );
}
