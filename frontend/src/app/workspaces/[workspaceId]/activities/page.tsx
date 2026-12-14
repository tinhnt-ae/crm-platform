import { Suspense } from "react";

import { SignedInNav } from "@/components/organisms/signed-in-nav";
import { WorkspaceDetail } from "@/components/organisms/workspace-detail";
import { WorkspaceNav } from "@/components/organisms/workspace-nav";
import { AppShell } from "@/components/templates/app-shell";

// The organisms read the workspace id from the URL, which needs a Suspense boundary during prerender.
export default function WorkspaceSectionPage() {
  return (
    <AppShell
      wide
      title="CRM Platform"
      homeHref="/workspaces"
      nav={<SignedInNav />}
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
