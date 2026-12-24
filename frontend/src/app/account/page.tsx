import { Suspense } from "react";

import { AccountPanel } from "@/components/organisms/account/account-panel";
import { WorkspaceSwitcher } from "@/components/organisms/workspace/workspace-switcher";
import { AppShell } from "@/components/templates/app-shell";

export default function AccountPage() {
  return (
    <AppShell
      title="CRM Platform"
      homeHref="/workspaces"
      nav={
        <Suspense fallback={null}>
          <WorkspaceSwitcher />
        </Suspense>
      }
    >
      <AccountPanel />
    </AppShell>
  );
}
