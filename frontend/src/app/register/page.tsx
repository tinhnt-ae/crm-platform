import { RegisterForm } from "@/components/organisms/register-form";
import { AppShell } from "@/components/templates/app-shell";

export default function RegisterPage() {
  return (
    <AppShell title="CRM Platform">
      <RegisterForm />
    </AppShell>
  );
}
