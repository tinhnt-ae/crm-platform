import { Suspense } from "react";

import { AccountLink } from "@/components/organisms/account-link";
import { WorkspaceDetail } from "@/components/organisms/workspace-detail";
import { WorkspaceNav } from "@/components/organisms/workspace-nav";
import { WorkspaceSwitcher } from "@/components/organisms/workspace-switcher";
import { AppShell } from "@/components/templates/app-shell";

// The organisms read the workspace id from the URL, which needs a Suspense boundary during prerender.
export default function WorkspaceSectionPage() {
  return (
    <AppShell
      wide
      title="CRM Platform"
      homeHref="/workspaces"
      switcher={
        <Suspense fallback={null}>
          <WorkspaceSwitcher inRail />
        </Suspense>
      }
      account={<AccountLink />}
      sidebar={
        <Suspense fallback={null}>
          <WorkspaceNav />
        </Suspense>
      }
    >
      <Suspense fallback={null}>
        <WorkspaceDetail section="activities" />
      </Suspense>
    </AppShell>
  );
}
