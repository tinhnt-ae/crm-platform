import { LoginForm } from "@/components/organisms/login-form";
import { AppShell } from "@/components/templates/app-shell";

export default function LoginPage() {
  return (
    <AppShell title="CRM Platform">
      <LoginForm />
    </AppShell>
  );
}
