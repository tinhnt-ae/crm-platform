import { Suspense } from "react";

import { AccountLink } from "@/components/organisms/account/account-link";
import { WorkspaceNav } from "@/components/organisms/workspace/workspace-nav";
import { WorkspaceProvider } from "@/components/organisms/workspace/workspace-provider";
import { WorkspaceSwitcher } from "@/components/organisms/workspace/workspace-switcher";
import { AppShell } from "@/components/templates/app-shell";

/**
 * The rail and the workspace stay in place while the section inside changes. The organisms read the
 * workspace id from the URL, which needs a Suspense boundary during prerender.
 */
export default function WorkspaceLayout({
  children,
}: LayoutProps<"/workspaces/[workspaceId]">) {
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
        <WorkspaceProvider>{children}</WorkspaceProvider>
      </Suspense>
    </AppShell>
  );
}
