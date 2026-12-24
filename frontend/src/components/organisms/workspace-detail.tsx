"use client";

import { AlertCircle, SearchX } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import { TextLink } from "@/components/atoms/text-link";
import { RecordListHeader } from "@/components/molecules/record-list";
import { WorkspaceNameForm } from "@/components/molecules/workspace-name-form";
import { WorkspaceActivities } from "@/components/organisms/workspace-activities";
import { WorkspaceApiKeys } from "@/components/organisms/workspace-api-keys";
import { WorkspaceContacts } from "@/components/organisms/workspace-contacts";
import { WorkspaceDeals } from "@/components/organisms/workspace-deals";
import { WorkspaceLeads } from "@/components/organisms/workspace-leads";
import { WorkspaceCustomers } from "@/components/organisms/workspace-customers";
import { WorkspaceOrders } from "@/components/organisms/workspace-orders";
import { WorkspaceMembers } from "@/components/organisms/workspace-members";
import { WorkspaceTickets } from "@/components/organisms/workspace-tickets";
import { canManageApiKeys } from "@/lib/api/api-keys";
import { roleLabel } from "@/lib/api/members";
import {
  canRename,
  getWorkspace,
  renameWorkspace,
  type Workspace,
} from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "missing" }
  | { kind: "error"; message: string }
  | { kind: "ready"; workspace: Workspace };

export type WorkspaceSection =
  | "customers"
  | "contacts"
  | "leads"
  | "deals"
  | "orders"
  | "activities"
  | "tickets"
  | "members"
  | "settings";

/**
 * Organism: the workspace named in the URL, showing one section of it. Settings (rename for Owner and
 * Admin, API keys) is drawn here; every other section is an organism of its own.
 */
export function WorkspaceDetail({
  section = "settings",
}: {
  section?: WorkspaceSection;
}) {
  const router = useRouter();
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const [state, setState] = useState<State>({ kind: "loading" });

  const load = useCallback(async () => {
    setState({ kind: "loading" });
    const result = await getWorkspace(workspaceId);
    if (result.ok) {
      setState({ kind: "ready", workspace: result.data });
    } else if (result.status === 401) {
      router.replace("/login");
    } else if (result.status === 404 || result.status === 400) {
      setState({ kind: "missing" });
    } else {
      setState({ kind: "error", message: result.message });
    }
  }, [workspaceId, router]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /** Re-reads the workspace without a loading state, e.g. after the caller's own role changed. */
  const refresh = useCallback(async () => {
    const result = await getWorkspace(workspaceId);
    if (result.ok) setState({ kind: "ready", workspace: result.data });
    else if (result.status === 404) setState({ kind: "missing" });
  }, [workspaceId]);

  if (state.kind === "loading") {
    return (
      <div
        role="status"
        aria-label="Loading workspace"
        className="flex flex-col gap-3 py-1"
      >
        <Skeleton className="h-6 w-32" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
    );
  }

  if (state.kind === "missing") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-14 text-center text-sm">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground"
        >
          <SearchX className="size-5" />
        </span>
        <div role="status" className="flex flex-col gap-1">
          <h2 className="text-base font-medium">Workspace not found</h2>
          <p className="text-sm text-muted-foreground">
            It doesn&apos;t exist, or you aren&apos;t a member of it.
          </p>
        </div>
        <TextLink href="/workspaces">Back to your workspaces</TextLink>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <div className="flex flex-col items-start gap-4">
        <p role="alert" className="flex items-center gap-2 text-sm">
          <AlertCircle
            className="size-4 shrink-0 text-destructive"
            aria-hidden="true"
          />
          {state.message}
        </p>
        <Button variant="outline" onClick={() => void load()}>
          Retry
        </Button>
      </div>
    );
  }

  const { workspace } = state;
  switch (section) {
    case "activities":
      return <WorkspaceActivities workspace={workspace} />;
    case "customers":
      return <WorkspaceCustomers workspace={workspace} />;
    case "contacts":
      return <WorkspaceContacts workspace={workspace} />;
    case "leads":
      return <WorkspaceLeads workspace={workspace} />;
    case "deals":
      return <WorkspaceDeals workspace={workspace} />;
    case "members":
      return (
        <WorkspaceMembers
          workspace={workspace}
          onChanged={() => void refresh()}
        />
      );
    case "orders":
      return <WorkspaceOrders workspace={workspace} />;
    case "tickets":
      return <WorkspaceTickets workspace={workspace} />;
  }
  return (
    <div className="flex flex-col">
      <RecordListHeader title="Settings" />
      <p className="text-sm text-muted-foreground md:mt-0.5">
        {workspace.name} ·{" "}
        <span className="sr-only">Your role in {workspace.name}: </span>
        {roleLabel(workspace.role)}
      </p>
      <section className="-mx-(--gutter) mt-3 flex flex-col gap-3 border-t px-(--gutter) py-5">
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
                setState({ kind: "ready", workspace: result.data });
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
        <div className="-mx-(--gutter) border-t px-(--gutter) pt-5">
          <WorkspaceApiKeys workspace={workspace} />
        </div>
      ) : null}
    </div>
  );
}
