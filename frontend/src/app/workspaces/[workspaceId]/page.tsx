import { Suspense } from "react";

import { SignedInNav } from "@/components/organisms/signed-in-nav";
import { WorkspaceDetail } from "@/components/organisms/workspace-detail";
import { AppShell } from "@/components/templates/app-shell";

// The organisms read the workspace id from the URL, which needs a Suspense boundary during prerender.
export default function WorkspacePage() {
  return (
    <AppShell title="CRM Platform" homeHref="/workspaces" nav={<SignedInNav />}>
      <Suspense fallback={null}>
        <WorkspaceDetail />
      </Suspense>
    </AppShell>
  );
}
