"use client";

import { Plus, Building2 } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import {
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListPages,
  RecordListSkeleton,
  RecordListToolbar,
} from "@/components/molecules/record-list";
import { CustomerDialog } from "@/components/organisms/customers/customer-dialog";
import { CustomerTable } from "@/components/organisms/customers/customer-table";
import { useCustomerActions } from "@/components/organisms/customers/use-customer-actions";
import { useCustomerList } from "@/components/organisms/customers/use-customer-list";
import { CUSTOMERS_PAGE_SIZE, type CustomerStatus } from "@/lib/api/customers";
import type { Workspace } from "@/lib/api/workspaces";

/**
 * Organism: the customers of a workspace. Write controls are a convenience for roles that may write;
 * the backend enforces every action, so a refused one just reports the error.
 */
export function WorkspaceCustomers({ workspace }: { workspace: Workspace }) {
  const list = useCustomerList(workspace);
  const actions = useCustomerActions(workspace, list);
  const { state, notice, status, setStatus, page, setPage, load } = list;
  const { writable } = actions;

  function narrow(change: () => void) {
    change();
    list.setPage(0);
    actions.reset();
    list.setNotice(undefined);
  }

  if (state.kind === "loading") {
    return <RecordListSkeleton title="Customers" label="Loading customers" />;
  }

  if (state.kind === "error") {
    return (
      <RecordListError
        title="Customers"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  const { items, total } = state.data;
  // The tab changes at once, the rows when they arrive.
  const shown = state.status;

  const createButton = writable ? (
    <Button onClick={actions.startCreate}>
      <Plus aria-hidden="true" />
      Add customer
    </Button>
  ) : undefined;
  // The backend counts the status being shown only.
  const countOf = (option: CustomerStatus) =>
    option === shown ? total : undefined;

  return (
    <div className="flex flex-1 flex-col">
      <RecordListHeader title="Customers" action={createButton} />
      <RecordListToolbar
        tabs={
          <SegmentedControl
            variant="underline"
            label="Customer status"
            value={status}
            options={[
              { value: "ACTIVE", label: "Active", count: countOf("ACTIVE") },
              {
                value: "ARCHIVED",
                label: "Archived",
                count: countOf("ARCHIVED"),
              },
            ]}
            onChange={(next) => narrow(() => setStatus(next))}
          />
        }
      />
      <RecordListNotice>{notice}</RecordListNotice>
      <CustomerDialog items={items} actions={actions} />
      {items.length === 0 ? (
        <RecordListEmpty
          icon={Building2}
          title={
            shown === "ACTIVE" ? "No customers yet" : "No archived customers"
          }
          hint={
            shown === "ACTIVE"
              ? "Deals, tickets and orders start with a customer."
              : "Archiving frees a slot in your plan."
          }
          action={shown === "ACTIVE" && writable ? createButton : undefined}
        />
      ) : (
        <CustomerTable items={items} actions={actions} />
      )}
      {items.length > 0 ? (
        <RecordListPages
          label="Customer pages"
          page={page}
          pageSize={CUSTOMERS_PAGE_SIZE}
          count={items.length}
          total={total}
          onPage={setPage}
        />
      ) : null}
    </div>
  );
}
