"use client";

import { AlertCircle, SearchX } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/atoms/card";
import { Badge } from "@/components/atoms/badge";
import { Skeleton } from "@/components/atoms/skeleton";
import { TextLink } from "@/components/atoms/text-link";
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

const SECTION_COPY: Record<
  WorkspaceSection,
  { title: string; subtitle: string }
> = {
  customers: {
    title: "Customers",
    subtitle: "People and companies you sell to or support.",
  },
  contacts: {
    title: "Contacts",
    subtitle: "The people you talk to at each customer.",
  },
  leads: {
    title: "Leads",
    subtitle:
      "People who may become customers, from first contact to won or lost.",
  },
  deals: {
    title: "Deals",
    subtitle: "Your sales pipeline, from first conversation to won.",
  },
  orders: {
    title: "Orders",
    subtitle: "What your customers bought, from draft to fulfilled.",
  },
  activities: {
    title: "Activities",
    subtitle: "Tasks, calls, meetings and notes for the whole workspace.",
  },
  tickets: {
    title: "Tickets",
    subtitle:
      "Customer questions and problems, from first message to resolution.",
  },
  members: {
    title: "Members",
    subtitle:
      "Who can see and change this workspace's data, and with which role.",
  },
  settings: {
    title: "Settings",
    subtitle: "Workspace name, API keys and other rarely changed options.",
  },
};

/**
 * Organism: the workspace named in the URL. A page header with its name and the caller's role, then
 * one section: customers, members or settings (rename, for Owner and Admin).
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
      <Card className="w-full max-w-md">
        <CardHeader>
          <div
            role="status"
            aria-label="Loading workspace"
            className="flex flex-col gap-3"
          >
            <Skeleton className="h-6 w-48 max-w-full" />
            <Skeleton className="h-4 w-24" />
          </div>
        </CardHeader>
      </Card>
    );
  }

  if (state.kind === "missing") {
    return (
      <Card animate className="w-full max-w-md">
        <CardContent className="flex flex-col items-start gap-4">
          <span
            aria-hidden="true"
            className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground"
          >
            <SearchX className="size-5" />
          </span>
          <div role="status" className="flex flex-col gap-1">
            <h2 className="text-xl font-semibold tracking-tight">
              Workspace not found
            </h2>
            <p className="text-sm text-muted-foreground">
              It doesn&apos;t exist, or you aren&apos;t a member of it.
            </p>
          </div>
          <TextLink href="/workspaces">Back to your workspaces</TextLink>
        </CardContent>
      </Card>
    );
  }

  if (state.kind === "error") {
    return (
      <Card animate className="w-full max-w-md">
        <CardContent className="flex flex-col items-start gap-4">
          <p role="alert" className="flex items-center gap-2 text-sm">
            <AlertCircle
              className="size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            {state.message}
          </p>
          <Button variant="outline" size="lg" onClick={() => void load()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { workspace } = state;
  // The pipeline draws its own header: a live subtitle and the owner filter and New deal actions.
  if (section === "deals") return <WorkspaceDeals workspace={workspace} />;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="truncate text-2xl font-semibold tracking-tight">
            {SECTION_COPY[section].title}
          </h2>
          <p className="text-sm text-muted-foreground">
            {SECTION_COPY[section].subtitle}
          </p>
        </div>
        <Badge tone="brand" className="ml-auto">
          <span className="sr-only">Your role in {workspace.name}: </span>
          {roleLabel(workspace.role)}
        </Badge>
      </div>
      {section === "customers" ? (
        <WorkspaceCustomers workspace={workspace} />
      ) : null}
      {section === "contacts" ? (
        <WorkspaceContacts workspace={workspace} />
      ) : null}
      {section === "leads" ? <WorkspaceLeads workspace={workspace} /> : null}
      {section === "activities" ? (
        <WorkspaceActivities workspace={workspace} />
      ) : null}
      {section === "orders" ? <WorkspaceOrders workspace={workspace} /> : null}
      {section === "tickets" ? (
        <WorkspaceTickets workspace={workspace} />
      ) : null}
      {section === "members" ? (
        <WorkspaceMembers
          workspace={workspace}
          onChanged={() => void refresh()}
        />
      ) : null}
      {section === "settings" ? (
        <Card animate className="w-full max-w-xl">
          <CardHeader>
            <CardTitle>
              <h3>General</h3>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {canRename(workspace.role) ? (
              <WorkspaceNameForm
                id="rename-workspace-name"
                label="Rename workspace"
                submitLabel="Save name"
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
            ) : (
              <p className="text-sm text-muted-foreground">
                Only Owners and Admins can rename this workspace.
              </p>
            )}
          </CardContent>
        </Card>
      ) : null}
      {section === "settings" && canManageApiKeys(workspace.role) ? (
        <WorkspaceApiKeys workspace={workspace} />
      ) : null}
    </div>
  );
}
