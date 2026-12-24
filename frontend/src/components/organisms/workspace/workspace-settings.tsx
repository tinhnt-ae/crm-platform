"use client";

import { useRouter } from "next/navigation";

import { RecordListHeader } from "@/components/molecules/record-list";
import { WorkspaceNameForm } from "@/components/molecules/workspace-name-form";
import { WorkspaceApiKeys } from "@/components/organisms/workspace/workspace-api-keys";
import { canManageApiKeys } from "@/lib/api/api-keys";
import { roleLabel } from "@/lib/api/members";
import {
  canRename,
  renameWorkspace,
  type Workspace,
} from "@/lib/api/workspaces";

/** Organism: the settings of a workspace: its name (Owner and Admin can change it) and its API keys. */
export function WorkspaceSettings({
  workspace,
  onRenamed,
}: {
  workspace: Workspace;
  onRenamed: (workspace: Workspace) => void;
}) {
  const router = useRouter();
  return (
    <div data-entering className="stagger flex flex-col">
      <RecordListHeader title="Settings" />
      <p className="animate-fade-in text-sm text-muted-foreground md:mt-0.5">
        {workspace.name} ·{" "}
        <span className="sr-only">Your role in {workspace.name}: </span>
        {roleLabel(workspace.role)}
      </p>
      <section className="-mx-(--gutter) mt-3 flex animate-fade-up flex-col gap-3 border-t px-(--gutter) py-5">
        <h3 className="text-base font-semibold">General</h3>
        {canRename(workspace.role) ? (
          <div className="max-w-xl">
            <WorkspaceNameForm
              id="rename-workspace-name"
              label="Rename workspace"
              submitLabel="Save name"
              inline
              initialValue={workspace.name}
              onSubmit={async (name) => {
                const result = await renameWorkspace(workspace.id, name);
                if (!result.ok) {
                  if (result.status === 401) router.replace("/login");
                  return result.message;
                }
                onRenamed(result.data);
              }}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">
            Only Owners and Admins can rename this workspace.
          </p>
        )}
      </section>
      {canManageApiKeys(workspace.role) ? (
        <div className="-mx-(--gutter) animate-fade-up border-t px-(--gutter) pt-5">
          <WorkspaceApiKeys workspace={workspace} />
        </div>
      ) : null}
    </div>
  );
}
