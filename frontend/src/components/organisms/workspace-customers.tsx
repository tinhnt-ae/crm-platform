"use client";

import { Archive, Pencil, Plus, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { CustomerForm } from "@/components/molecules/customer-form";
import {
  RecordCell,
  RecordHead,
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListPages,
  RecordListSkeleton,
  RecordListToolbar,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import type { ApiResult } from "@/lib/api/call";
import {
  archiveCustomer,
  canWriteCustomers,
  createCustomer,
  CUSTOMERS_PAGE_SIZE,
  customerErrorMessage,
  listCustomers,
  updateCustomer,
  type Customer,
  type CustomerInput,
  type CustomerPage,
  type CustomerStatus,
} from "@/lib/api/customers";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: CustomerPage };

type Mode =
  { kind: "idle" } | { kind: "create" } | { kind: "edit"; id: string };

/**
 * Organism: the customers of a workspace. Write controls are a convenience for roles that may write;
 * the backend enforces every action, so a refused one just reports the error.
 */
export function WorkspaceCustomers({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [status, setStatus] = useState<CustomerStatus>("ACTIVE");
  const [page, setPage] = useState(0);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends so the form stays visible.
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [archivingId, setArchivingId] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const writable = canWriteCustomers(workspace.role);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setState({ kind: "loading" });
      const result = await listCustomers(workspace.id, status, page);
      if (result.ok) {
        setState({ kind: "ready", data: result.data });
      } else if (result.status === 401) {
        router.replace("/login");
      } else {
        setState({ kind: "error", message: customerErrorMessage(result) });
      }
    },
    [workspace.id, status, page, router],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  /** Returns a message for a failure, or refreshes the list after a success. */
  async function settle(result: ApiResult<unknown>) {
    if (result.ok) {
      setNotice(undefined);
      await load(true);
      return undefined;
    }
    if (result.status === 401) {
      router.replace("/login");
      return undefined;
    }
    return customerErrorMessage(result);
  }

  async function save(values: CustomerInput) {
    const result =
      mode.kind === "edit"
        ? await updateCustomer(workspace.id, mode.id, values)
        : await createCustomer(workspace.id, values);
    const failure = await settle(result);
    if (!failure && result.ok) setOpen(false);
    return failure;
  }

  async function archive(id: string) {
    setBusyId(id);
    setArchivingId(undefined);
    const failure = await settle(await archiveCustomer(workspace.id, id));
    if (failure) {
      setNotice(failure);
      await load(true);
    }
    setBusyId(undefined);
  }

  function startCreate() {
    setMode({ kind: "create" });
    setOpen(true);
  }

  function chooseStatus(next: CustomerStatus) {
    setStatus(next);
    setPage(0);
    setOpen(false);
    setMode({ kind: "idle" });
    setArchivingId(undefined);
    setNotice(undefined);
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
  const editing =
    mode.kind === "edit" ? items.find((c) => c.id === mode.id) : undefined;
  const formOpen = open && (mode.kind === "create" || !!editing);

  const createButton = writable ? (
    <Button onClick={startCreate}>
      <Plus aria-hidden="true" />
      Add customer
    </Button>
  ) : undefined;
  // The backend counts the status being shown only.
  const countOf = (option: CustomerStatus) =>
    option === status ? total : undefined;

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
            onChange={chooseStatus}
          />
        }
      />
      <RecordListNotice>{notice}</RecordListNotice>
      <Dialog
        open={formOpen}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) setMode({ kind: "idle" });
        }}
      >
        <DialogContent
          title={
            mode.kind === "edit"
              ? `Edit ${editing?.name ?? ""}`
              : "Add a customer"
          }
          description="Only the name is required."
        >
          {mode.kind === "create" ? (
            <CustomerForm
              label="Add a customer"
              submitLabel="Add customer"
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" && editing ? (
            <CustomerForm
              key={editing.id}
              label={`Edit ${editing.name}`}
              submitLabel="Save changes"
              initial={editing}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      {items.length === 0 ? (
        <RecordListEmpty
          icon={Users}
          title={
            status === "ACTIVE" ? "No customers yet" : "No archived customers"
          }
          hint={
            status === "ACTIVE"
              ? "Add your first customer so deals, tickets and orders have someone to belong to."
              : "Archived customers appear here. Archiving frees a slot against the plan limit."
          }
          action={status === "ACTIVE" && writable ? createButton : undefined}
        />
      ) : (
        <RecordTable
          head={
            <>
              <RecordHead>Customer</RecordHead>
              <RecordHead>Company</RecordHead>
              <RecordHead className="max-lg:hidden">Phone</RecordHead>
              <RecordHead className="max-xl:hidden">Added</RecordHead>
              <RecordHead className="w-24 text-right">
                <span className="sr-only">Actions</span>
              </RecordHead>
            </>
          }
        >
          {items.map((customer) => (
            <CustomerRow
              key={customer.id}
              customer={customer}
              writable={writable && customer.status === "ACTIVE"}
              busy={busyId === customer.id}
              confirming={archivingId === customer.id}
              onEdit={() => {
                setMode({ kind: "edit", id: customer.id });
                setOpen(true);
              }}
              onAskArchive={() => setArchivingId(customer.id)}
              onCancelArchive={() => setArchivingId(undefined)}
              onArchive={() => void archive(customer.id)}
            />
          ))}
        </RecordTable>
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

type CustomerRowProps = {
  customer: Customer;
  writable: boolean;
  busy: boolean;
  confirming: boolean;
  onEdit: () => void;
  onAskArchive: () => void;
  onCancelArchive: () => void;
  onArchive: () => void;
};

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function CustomerRow({
  customer,
  writable,
  busy,
  confirming,
  onEdit,
  onAskArchive,
  onCancelArchive,
  onArchive,
}: CustomerRowProps) {
  const muted = <span className="text-muted-foreground">-</span>;
  return (
    <RecordRow className="max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center">
      <RecordCell className="md:max-w-0 md:min-w-40">
        <p className="truncate font-medium">{customer.name}</p>
        {customer.email ? (
          <p className="truncate text-muted-foreground">{customer.email}</p>
        ) : null}
      </RecordCell>
      <RecordCell className="max-md:hidden">
        {customer.company || muted}
      </RecordCell>
      <RecordCell className="max-lg:hidden">
        {customer.phone || muted}
      </RecordCell>
      <RecordCell className="text-muted-foreground max-xl:hidden">
        {dateFormat.format(new Date(customer.createdAt))}
      </RecordCell>
      <RecordCell className="text-right max-md:col-start-2 max-md:row-start-1 md:py-1">
        {writable ? (
          confirming ? (
            <span
              role="group"
              aria-label={`Confirm archiving ${customer.name}`}
              className="inline-flex items-center gap-2"
            >
              <Button variant="destructive" loading={busy} onClick={onArchive}>
                Archive
              </Button>
              <Button variant="outline" onClick={onCancelArchive}>
                Cancel
              </Button>
            </span>
          ) : (
            <span className="-mr-2 inline-flex items-center align-middle">
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Edit ${customer.name}`}
                onClick={onEdit}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Archive ${customer.name}`}
                loading={busy}
                onClick={onAskArchive}
              >
                <Archive />
              </Button>
            </span>
          )
        ) : null}
      </RecordCell>
    </RecordRow>
  );
}
