"use client";

import { LifeBuoy, Plus } from "lucide-react";

import { Button } from "@/components/atoms/button";
import {
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListPages,
  RecordListSkeleton,
} from "@/components/molecules/record-list";
import { TicketDialog } from "@/components/organisms/tickets/ticket-dialog";
import { TicketTable } from "@/components/organisms/tickets/ticket-table";
import { TicketToolbar } from "@/components/organisms/tickets/ticket-toolbar";
import { useTicketDialog } from "@/components/organisms/tickets/use-ticket-dialog";
import { useTicketList } from "@/components/organisms/tickets/use-ticket-list";
import { TICKETS_PAGE_SIZE } from "@/lib/api/tickets";
import type { Workspace } from "@/lib/api/workspaces";

/**
 * Organism: the support tickets of a workspace with status tabs, search and priority, assignee and
 * customer filters. A row opens the ticket with its message thread in a side panel, where it is also
 * edited; a new ticket uses a dialog. Write controls are a convenience for roles that may write; the
 * backend enforces every action, so a refused one just reports the error.
 */
export function WorkspaceTickets({ workspace }: { workspace: Workspace }) {
  const list = useTicketList(workspace);
  const dialog = useTicketDialog(workspace, list);
  const {
    state,
    refreshing,
    notice,
    tab,
    priority,
    assignee,
    customerId,
    search,
    page,
    setPage,
    load,
  } = list;
  const { writable } = dialog;

  function narrow(change: () => void) {
    change();
    list.setPage(0);
    dialog.reset();
    list.setNotice(undefined);
  }

  if (state.kind === "loading") {
    return <RecordListSkeleton title="Tickets" label="Loading tickets" />;
  }

  if (state.kind === "error") {
    return (
      <RecordListError
        title="Tickets"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  const { items, total, counts } = state.data;
  const filtered =
    priority !== "" || assignee !== "" || customerId !== "" || search !== "";
  const createButton = writable ? (
    <Button onClick={dialog.startCreate}>
      <Plus aria-hidden="true" />
      New ticket
    </Button>
  ) : undefined;

  return (
    <div className="flex flex-1 flex-col" aria-busy={refreshing}>
      <RecordListHeader title="Tickets" action={createButton} />
      <TicketToolbar list={list} counts={counts} narrow={narrow} />
      <RecordListNotice>{notice}</RecordListNotice>
      <TicketDialog workspace={workspace} list={list} dialog={dialog} />
      {items.length === 0 ? (
        <RecordListEmpty
          icon={LifeBuoy}
          title={
            filtered || tab !== "ALL" ? "No matching tickets" : "No tickets yet"
          }
          hint={
            filtered || tab !== "ALL"
              ? "Try a different filter."
              : "Open one when a customer needs help."
          }
          action={
            !filtered && tab === "ALL" && writable ? createButton : undefined
          }
        />
      ) : (
        <TicketTable
          items={items}
          members={list.members}
          openId={dialog.dialogOpen ? dialog.current?.id : undefined}
          onOpen={dialog.view}
        />
      )}
      {items.length > 0 ? (
        <RecordListPages
          label="Ticket pages"
          page={page}
          pageSize={TICKETS_PAGE_SIZE}
          count={items.length}
          total={total}
          onPage={setPage}
        />
      ) : null}
    </div>
  );
}
