"use client";

import { Archive, Contact as ContactIcon, Pencil, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { cn } from "cn";

import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Select } from "@/components/atoms/select";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { ContactForm } from "@/components/molecules/contact-form";
import {
  FILTER,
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
  archiveContact,
  canWriteContacts,
  contactErrorMessage,
  CONTACTS_PAGE_SIZE,
  createContact,
  listContacts,
  listCustomerChoices,
  updateContact,
  type Contact,
  type ContactInput,
  type ContactPage,
  type ContactStatus,
  type CustomerChoice,
} from "@/lib/api/contacts";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: ContactPage };

type Mode =
  { kind: "idle" } | { kind: "create" } | { kind: "edit"; id: string };

/**
 * Organism: the contacts of a workspace, filterable by status and customer. Write controls are a
 * convenience for roles that may write; the backend enforces every action, so a refused one just
 * reports the error.
 */
export function WorkspaceContacts({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [customers, setCustomers] = useState<CustomerChoice[]>([]);
  const [status, setStatus] = useState<ContactStatus>("ACTIVE");
  const [customerId, setCustomerId] = useState("");
  const [page, setPage] = useState(0);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends so the form stays visible.
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [archivingId, setArchivingId] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const writable = canWriteContacts(workspace.role);
  const customerNames = useMemo(
    () => new Map(customers.map((c) => [c.id, c])),
    [customers],
  );
  const hasActiveCustomer = customers.some((c) => !c.archived);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setState({ kind: "loading" });
      const [result, choices] = await Promise.all([
        listContacts(workspace.id, status, customerId || undefined, page),
        listCustomerChoices(workspace.id),
      ]);
      if (choices.ok) setCustomers(choices.data);
      if (result.ok) {
        setState({ kind: "ready", data: result.data });
      } else if (result.status === 401) {
        router.replace("/login");
      } else {
        setState({ kind: "error", message: contactErrorMessage(result) });
      }
    },
    [workspace.id, status, customerId, page, router],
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
    return contactErrorMessage(result);
  }

  async function save(values: ContactInput) {
    const result =
      mode.kind === "edit"
        ? await updateContact(workspace.id, mode.id, values)
        : await createContact(workspace.id, values);
    const failure = await settle(result);
    if (!failure && result.ok) setOpen(false);
    return failure;
  }

  async function archive(id: string) {
    setBusyId(id);
    setArchivingId(undefined);
    const failure = await settle(await archiveContact(workspace.id, id));
    if (failure) {
      setNotice(failure);
      await load(true);
    }
    setBusyId(undefined);
  }

  function resetView() {
    setPage(0);
    setOpen(false);
    setMode({ kind: "idle" });
    setArchivingId(undefined);
    setNotice(undefined);
  }

  function chooseStatus(next: ContactStatus) {
    setStatus(next);
    resetView();
  }

  function chooseCustomer(next: string) {
    setCustomerId(next);
    resetView();
  }

  function startCreate() {
    setMode({ kind: "create" });
    setOpen(true);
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
  const editing =
    mode.kind === "edit" ? items.find((c) => c.id === mode.id) : undefined;
  const formOpen = open && (mode.kind === "create" || !!editing);
  const canAdd = writable && hasActiveCustomer;
  const filtered = customerId !== "";

  const createButton = canAdd ? (
    <Button onClick={startCreate}>
      <Plus aria-hidden="true" />
      Add contact
    </Button>
  ) : undefined;
  // The backend counts the status being shown only.
  const countOf = (option: ContactStatus) =>
    option === status ? total : undefined;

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
            onChange={chooseStatus}
          />
        }
      >
        <Select
          aria-label="Filter by customer"
          className={cn(FILTER, "max-md:col-span-full md:w-48")}
          value={customerId}
          onChange={(e) => chooseCustomer(e.target.value)}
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
              : "Add a contact"
          }
          description="A contact belongs to one customer. Only the customer and name are required."
        >
          {mode.kind === "create" ? (
            <ContactForm
              label="Add a contact"
              submitLabel="Add contact"
              customers={customers}
              defaultCustomerId={customerId}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" && editing ? (
            <ContactForm
              key={editing.id}
              label={`Edit ${editing.name}`}
              submitLabel="Save changes"
              customers={customers}
              initial={editing}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
      {items.length === 0 ? (
        <RecordListEmpty
          icon={ContactIcon}
          title={
            status === "ACTIVE" ? "No contacts yet" : "No archived contacts"
          }
          hint={
            status !== "ACTIVE"
              ? "Archived contacts appear here."
              : filtered
                ? "This customer has no contacts yet."
                : hasActiveCustomer
                  ? "Add the people you talk to at each customer."
                  : "Add a customer first, then add the people you talk to there."
          }
          action={status === "ACTIVE" && canAdd ? createButton : undefined}
        />
      ) : (
        <RecordTable
          head={
            <>
              <RecordHead>Contact</RecordHead>
              <RecordHead>Customer</RecordHead>
              <RecordHead className="max-lg:hidden">Phone</RecordHead>
              <RecordHead className="max-xl:hidden">Added</RecordHead>
              <RecordHead className="w-24 text-right">
                <span className="sr-only">Actions</span>
              </RecordHead>
            </>
          }
        >
          {items.map((contact) => (
            <ContactRow
              key={contact.id}
              contact={contact}
              customerName={customerNames.get(contact.customerId)?.name}
              writable={writable && contact.status === "ACTIVE"}
              busy={busyId === contact.id}
              confirming={archivingId === contact.id}
              onEdit={() => {
                setMode({ kind: "edit", id: contact.id });
                setOpen(true);
              }}
              onAskArchive={() => setArchivingId(contact.id)}
              onCancelArchive={() => setArchivingId(undefined)}
              onArchive={() => void archive(contact.id)}
            />
          ))}
        </RecordTable>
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

type ContactRowProps = {
  contact: Contact;
  customerName?: string;
  writable: boolean;
  busy: boolean;
  confirming: boolean;
  onEdit: () => void;
  onAskArchive: () => void;
  onCancelArchive: () => void;
  onArchive: () => void;
};

const dateFormat = new Intl.DateTimeFormat("en", { dateStyle: "medium" });

function ContactRow({
  contact,
  customerName,
  writable,
  busy,
  confirming,
  onEdit,
  onAskArchive,
  onCancelArchive,
  onArchive,
}: ContactRowProps) {
  const muted = <span className="text-muted-foreground">-</span>;
  return (
    <RecordRow className="max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center">
      <RecordCell className="md:max-w-0 md:min-w-40">
        <p className="truncate">
          <span className="font-medium">{contact.name}</span>
          {contact.jobTitle ? (
            <span className="ml-2 text-muted-foreground">
              {contact.jobTitle}
            </span>
          ) : null}
        </p>
        {contact.email ? (
          <p className="truncate text-muted-foreground">{contact.email}</p>
        ) : null}
      </RecordCell>
      <RecordCell className="max-md:col-start-1 max-md:row-start-2 max-md:truncate max-md:text-muted-foreground">
        {customerName ?? muted}
      </RecordCell>
      <RecordCell className="max-lg:hidden">
        {contact.phone || muted}
      </RecordCell>
      <RecordCell className="text-muted-foreground max-xl:hidden">
        {dateFormat.format(new Date(contact.createdAt))}
      </RecordCell>
      <RecordCell className="text-right max-md:col-start-2 max-md:row-start-1 max-md:row-span-2 md:py-1">
        {writable ? (
          confirming ? (
            <span
              role="group"
              aria-label={`Confirm archiving ${contact.name}`}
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
                aria-label={`Edit ${contact.name}`}
                onClick={onEdit}
              >
                <Pencil />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label={`Archive ${contact.name}`}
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
