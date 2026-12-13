import { AccountPanel } from "@/components/organisms/account-panel";
import { AppShell } from "@/components/templates/app-shell";

export default function AccountPage() {
  return (
    <AppShell title="CRM Platform">
      <AccountPanel />
    </AppShell>
  );
}
