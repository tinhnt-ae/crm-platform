import { SignedInNav } from "@/components/organisms/account/signed-in-nav";
import { WorkspaceList } from "@/components/organisms/workspace/workspace-list";
import { AppShell } from "@/components/templates/app-shell";

export default function WorkspacesPage() {
  return (
    <AppShell title="CRM Platform" homeHref="/workspaces" nav={<SignedInNav />}>
      <WorkspaceList />
    </AppShell>
  );
}
