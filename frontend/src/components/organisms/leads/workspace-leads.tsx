"use client";

import { Plus, Target } from "lucide-react";

import { Button } from "@/components/atoms/button";
import {
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListPages,
  RecordListSkeleton,
} from "@/components/molecules/record-list";
import { LeadDialog } from "@/components/organisms/leads/lead-dialog";
import { LeadTable } from "@/components/organisms/leads/lead-table";
import { LeadToolbar } from "@/components/organisms/leads/lead-toolbar";
import { useLeadActions } from "@/components/organisms/leads/use-lead-actions";
import { useLeadList } from "@/components/organisms/leads/use-lead-list";
import { LEADS_PAGE_SIZE } from "@/lib/api/leads";
import type { Workspace } from "@/lib/api/workspaces";

/**
 * Organism: the leads of a workspace with status tabs, search and source and owner filters. Write
 * controls are a convenience for roles that may write; the backend enforces every action, so a
 * refused one just reports the error. Converting a lead creates a contact (and, if asked, a customer)
 * and makes the lead read-only.
 */
export function WorkspaceLeads({ workspace }: { workspace: Workspace }) {
  const list = useLeadList(workspace);
  const actions = useLeadActions(workspace, list);
  const {
    state,
    refreshing,
    notice,
    tab,
    source,
    owner,
    search,
    page,
    setPage,
    load,
  } = list;
  const { writable } = actions;

  function narrow(change: () => void) {
    change();
    list.setPage(0);
    actions.reset();
    list.setNotice(undefined);
  }

  if (state.kind === "loading") {
    return <RecordListSkeleton title="Leads" label="Loading leads" />;
  }

  if (state.kind === "error") {
    return (
      <RecordListError
        title="Leads"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  const { items, total, counts } = state.data;
  const filtered = source !== "" || owner !== "" || search !== "";

  const createButton = writable ? (
    <Button onClick={actions.startCreate}>
      <Plus aria-hidden="true" />
      Add lead
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-1 flex-col" aria-busy={refreshing}>
      <RecordListHeader title="Leads" action={createButton} />
      <LeadToolbar list={list} counts={counts} narrow={narrow} />
      <RecordListNotice>{notice}</RecordListNotice>
      <LeadDialog items={items} owners={list.owners ?? []} actions={actions} />
      {items.length === 0 ? (
        <RecordListEmpty
          icon={Target}
          title={
            filtered || tab !== "ALL" ? "No matching leads" : "No leads yet"
          }
          hint={
            filtered || tab !== "ALL"
              ? "Try a different filter."
              : "Add people who might become customers."
          }
          action={
            !filtered && tab === "ALL" && writable ? createButton : undefined
          }
        />
      ) : (
        <LeadTable
          workspaceId={workspace.id}
          items={items}
          owners={list.owners}
          actions={actions}
        />
      )}
      {items.length > 0 ? (
        <RecordListPages
          label="Lead pages"
          page={page}
          pageSize={LEADS_PAGE_SIZE}
          count={items.length}
          total={total}
          onPage={setPage}
        />
      ) : null}
    </div>
  );
}
