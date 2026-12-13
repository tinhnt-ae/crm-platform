import { Suspense } from "react";

import { WorkspaceDetail } from "@/components/organisms/workspace-detail";
import { WorkspaceSwitcher } from "@/components/organisms/workspace-switcher";
import { AppShell } from "@/components/templates/app-shell";

// The organisms read the workspace id from the URL, which needs a Suspense boundary during prerender.
export default function WorkspacePage() {
  return (
    <AppShell
      title="CRM Platform"
      nav={
        <Suspense fallback={null}>
          <WorkspaceSwitcher />
        </Suspense>
      }
    >
      <Suspense fallback={null}>
        <WorkspaceDetail />
      </Suspense>
    </AppShell>
  );
}
