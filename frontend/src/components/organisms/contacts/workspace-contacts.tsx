"use client";

import { cn } from "cn";
import { Contact as ContactIcon, Plus } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import {
  FILTER,
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListPages,
  RecordListSkeleton,
  RecordListToolbar,
} from "@/components/molecules/record-list";
import { ContactDialog } from "@/components/organisms/contacts/contact-dialog";
import { ContactTable } from "@/components/organisms/contacts/contact-table";
import { useContactActions } from "@/components/organisms/contacts/use-contact-actions";
import { useContactList } from "@/components/organisms/contacts/use-contact-list";
import { CONTACTS_PAGE_SIZE, type ContactStatus } from "@/lib/api/contacts";
import type { Workspace } from "@/lib/api/workspaces";

/**
 * Organism: the contacts of a workspace, filterable by status and customer. Write controls are a
 * convenience for roles that may write; the backend enforces every action, so a refused one just
 * reports the error.
 */
export function WorkspaceContacts({ workspace }: { workspace: Workspace }) {
  const list = useContactList(workspace);
  const actions = useContactActions(workspace, list);
  const {
    state,
    notice,
    status,
    setStatus,
    page,
    setPage,
    load,
    customers,
    customerId,
    setCustomerId,
  } = list;
  const { writable } = actions;

  function narrow(change: () => void) {
    change();
    list.setPage(0);
    actions.reset();
    list.setNotice(undefined);
  }

  if (state.kind === "loading") {
    return <RecordListSkeleton title="Contacts" label="Loading contacts" />;
  }

  if (state.kind === "error") {
    return (
      <RecordListError
        title="Contacts"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  const { items, total } = state.data;
  // The tab changes at once, the rows when they arrive.
  const shown = state.status;
  const hasActiveCustomer = customers.some((c) => !c.archived);
  const canAdd = writable && hasActiveCustomer;
  const filtered = customerId !== "";

  const createButton = canAdd ? (
    <Button onClick={actions.startCreate}>
      <Plus aria-hidden="true" />
      Add contact
    </Button>
  ) : undefined;
  // The backend counts the status being shown only.
  const countOf = (option: ContactStatus) =>
    option === shown ? total : undefined;

  return (
    <div className="flex flex-1 flex-col">
      <RecordListHeader title="Contacts" action={createButton} />
      <RecordListToolbar
        beside="md"
        tabs={
          <SegmentedControl
            variant="underline"
            label="Contact status"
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
      >
        <Select
          aria-label="Filter by customer"
          className={cn(FILTER, "max-md:col-span-full md:w-48")}
          value={customerId}
          onChange={(e) => narrow(() => setCustomerId(e.target.value))}
        >
          <option value="">All customers</option>
          {customers.map((c) => (
            <option key={c.id} value={c.id}>
              {c.archived ? `${c.name} (archived)` : c.name}
            </option>
          ))}
        </Select>
      </RecordListToolbar>
      <RecordListNotice>{notice}</RecordListNotice>
      <ContactDialog
        items={items}
        customers={customers}
        customerId={customerId}
        actions={actions}
      />
      {items.length === 0 ? (
        <RecordListEmpty
          icon={ContactIcon}
          title={
            shown === "ACTIVE" ? "No contacts yet" : "No archived contacts"
          }
          hint={
            shown !== "ACTIVE"
              ? "Archived contacts appear here."
              : filtered
                ? "Add who you talk to at this customer."
                : hasActiveCustomer
                  ? "Add the people you talk to."
                  : "Add a customer first."
          }
          action={shown === "ACTIVE" && canAdd ? createButton : undefined}
        />
      ) : (
        <ContactTable items={items} customers={customers} actions={actions} />
      )}
      {items.length > 0 ? (
        <RecordListPages
          label="Contact pages"
          page={page}
          pageSize={CONTACTS_PAGE_SIZE}
          count={items.length}
          total={total}
          onPage={setPage}
        />
      ) : null}
    </div>
  );
}
