"use client";

import { cn } from "cn";
import { Handshake, Plus } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Select } from "@/components/atoms/select";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  FILTER,
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListTotals,
} from "@/components/molecules/record-list";
import {
  DealBoard,
  DealBoardSkeleton,
} from "@/components/organisms/deals/deal-board";
import { DealDialog } from "@/components/organisms/deals/deal-dialog";
import { useDealBoard } from "@/components/organisms/deals/use-deal-board";
import { useDealDialog } from "@/components/organisms/deals/use-deal-dialog";
import { canWriteDeals, formatMoney, UNASSIGNED } from "@/lib/api/deals";
import type { Workspace } from "@/lib/api/workspaces";

/**
 * Organism: the deal pipeline of a workspace, full width. Cards move between columns by drag and
 * drop or the arrow keys; every other change happens in a dialog. Write controls are a convenience
 * for roles that may write; the backend enforces every action, so a refused one just reports the
 * error and the board is read again.
 */
export function WorkspaceDeals({ workspace }: { workspace: Workspace }) {
  const board = useDealBoard(workspace);
  const dialog = useDealDialog(workspace, board);
  const {
    state,
    owner,
    setOwner,
    owners,
    notice,
    setNotice,
    announcement,
    load,
  } = board;
  const { mode, formOpen, startCreate, startEdit } = dialog;
  const writable = canWriteDeals(workspace.role);

  const data = state.kind === "ready" ? state.board : undefined;
  const dealCount = data?.openCount ?? 0;
  const totals = [
    {
      label: `open in ${dealCount} ${dealCount === 1 ? "deal" : "deals"}`,
      value: data ? formatMoney(data.openAmount) : "-",
    },
    {
      label: "won this month",
      value: data ? formatMoney(data.wonThisMonthAmount) : "-",
    },
  ];
  const empty =
    data !== undefined &&
    !owner &&
    data.columns.every((column) => column.count === 0);

  const createButton = writable ? (
    <Button onClick={() => startCreate()}>
      <Plus className="size-4" aria-hidden="true" />
      New deal
    </Button>
  ) : undefined;

  if (state.kind === "error") {
    return (
      <RecordListError
        title="Deals"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <RecordListHeader title="Deals" action={createButton} />
      {empty ? null : (
        <div className="-mx-(--gutter) flex flex-col gap-3 border-b px-(--gutter) pb-3 md:mt-2 md:flex-row md:items-center md:justify-between md:gap-5">
          {data ? (
            <RecordListTotals totals={totals} className="md:mt-0" />
          ) : (
            <Skeleton className="h-10 w-64 md:h-4" />
          )}
          <Select
            aria-label="Owner"
            value={owner}
            onChange={(e) => {
              setOwner(e.target.value);
              setNotice(undefined);
            }}
            className={cn(FILTER, "md:w-48")}
          >
            <option value="">All owners</option>
            <option value={UNASSIGNED}>Unassigned</option>
            {(owners ?? []).map((o) => (
              <option key={o.id} value={o.id}>
                {o.email}
              </option>
            ))}
          </Select>
        </div>
      )}
      <div aria-live="polite" className="sr-only">
        {announcement}
      </div>
      <RecordListNotice>{notice}</RecordListNotice>
      {state.kind === "loading" ? <DealBoardSkeleton /> : null}
      {empty ? (
        <RecordListEmpty
          icon={Handshake}
          title="No deals yet"
          hint={
            writable
              ? "Add one to start your pipeline."
              : "Nobody has added one yet."
          }
          action={createButton}
        />
      ) : null}
      {data && !empty ? (
        <DealBoard
          columns={data.columns}
          board={board}
          writable={writable}
          openId={formOpen && mode.kind === "edit" ? mode.deal.id : undefined}
          onOpen={startEdit}
          onAdd={startCreate}
        />
      ) : null}
      <DealDialog workspace={workspace} owners={owners ?? []} dialog={dialog} />
    </div>
  );
}
