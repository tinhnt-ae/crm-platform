"use client";

import { AlertCircle, SearchX } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { TextLink } from "@/components/atoms/text-link";
import { RecordListSkeleton } from "@/components/molecules/record-list";
import { WorkspaceActivities } from "@/components/organisms/activities/workspace-activities";
import { useWorkspace } from "@/components/organisms/workspace/workspace-provider";
import { WorkspaceSettings } from "@/components/organisms/workspace/workspace-settings";
import { WorkspaceContacts } from "@/components/organisms/contacts/workspace-contacts";
import { WorkspaceDeals } from "@/components/organisms/deals/workspace-deals";
import { WorkspaceLeads } from "@/components/organisms/leads/workspace-leads";
import { WorkspaceCustomers } from "@/components/organisms/customers/workspace-customers";
import { WorkspaceOrders } from "@/components/organisms/orders/workspace-orders";
import { WorkspaceMembers } from "@/components/organisms/members/workspace-members";
import { WorkspaceTickets } from "@/components/organisms/tickets/workspace-tickets";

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

/** Organism: one section of the workspace that `WorkspaceProvider` holds, or why it cannot be shown. */
export function WorkspaceDetail({
  section = "settings",
}: {
  section?: WorkspaceSection;
}) {
  const { state, reload, refresh, setWorkspace } = useWorkspace();

  if (state.kind === "loading") {
    return (
      <RecordListSkeleton
        title={section[0].toUpperCase() + section.slice(1)}
        label="Loading workspace"
      />
    );
  }

  if (state.kind === "missing") {
    return (
      <div className="flex flex-1 animate-fade-up flex-col items-center justify-center gap-3 px-4 py-14 text-center text-sm">
        <span
          aria-hidden="true"
          className="grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground"
        >
          <SearchX className="size-5" />
        </span>
        <div role="status" className="flex animate-fade-up flex-col gap-1">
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
        <Button variant="outline" onClick={reload}>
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
    case "settings":
      return (
        <WorkspaceSettings workspace={workspace} onRenamed={setWorkspace} />
      );
    case "tickets":
      return <WorkspaceTickets workspace={workspace} />;
  }
}
