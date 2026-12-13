"use client";

import {
  AlertCircle,
  Archive,
  Contact as ContactIcon,
  Pencil,
  Plus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Card, CardContent, CardTitle } from "@/components/atoms/card";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Select } from "@/components/atoms/select";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";
import { ContactForm } from "@/components/molecules/contact-form";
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

  const heading = (subtitle?: string) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <CardTitle className="text-base">
        <h3>All contacts</h3>
      </CardTitle>
      {subtitle ? (
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      ) : null}
    </div>
  );

  if (state.kind === "loading") {
    return (
      <Card className="w-full gap-0 py-0">
        <div className="flex items-center gap-3 border-b p-4">{heading()}</div>
        <div
          role="status"
          aria-label="Loading contacts"
          className="flex flex-col divide-y"
        >
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-4 px-4 py-4">
              <Skeleton className="h-4 w-40 max-w-full" />
              <Skeleton className="hidden h-4 w-32 md:block" />
              <Skeleton className="ml-auto hidden h-4 w-48 lg:block" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (state.kind === "error") {
    return (
      <Card animate className="w-full gap-0 py-0">
        <div className="flex items-center gap-3 border-b p-4">{heading()}</div>
        <CardContent className="flex flex-col items-start gap-4 p-4">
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
        </CardContent>
      </Card>
    );
  }

  const { items, total } = state.data;
  const lastPage = Math.max(0, Math.ceil(total / CONTACTS_PAGE_SIZE) - 1);
  const editing =
    mode.kind === "edit" ? items.find((c) => c.id === mode.id) : undefined;
  const formOpen = open && (mode.kind === "create" || !!editing);
  const canAdd = writable && hasActiveCustomer;
  const filtered = customerId !== "";

  return (
    <Card animate className="w-full gap-0 py-0">
      <div className="flex flex-wrap items-center gap-3 border-b p-4">
        {heading(
          `${total} ${status === "ACTIVE" ? "active" : "archived"} ${total === 1 ? "contact" : "contacts"} in ${workspace.name}`,
        )}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <Select
            aria-label="Filter by customer"
            className="h-8 w-48 text-sm"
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
          <SegmentedControl
            label="Contact status"
            value={status}
            options={[
              { value: "ACTIVE", label: "Active" },
              { value: "ARCHIVED", label: "Archived" },
            ]}
            onChange={chooseStatus}
          />
          {canAdd ? (
            <Button onClick={startCreate}>
              <Plus aria-hidden="true" />
              Add contact
            </Button>
          ) : null}
        </div>
      </div>
      {notice ? (
        <p
          role="alert"
          className="animate-fade-up m-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {notice}
        </p>
      ) : null}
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
        <div
          role="status"
          className="flex flex-col items-center gap-3 px-4 py-14 text-center"
        >
          <span
            aria-hidden="true"
            className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground"
          >
            <ContactIcon className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-base font-medium">
              {status === "ACTIVE" ? "No contacts yet" : "No archived contacts"}
            </p>
            <p className="max-w-xs text-sm text-muted-foreground">
              {status !== "ACTIVE"
                ? "Archived contacts appear here."
                : filtered
                  ? "This customer has no contacts yet."
                  : hasActiveCustomer
                    ? "Add the people you talk to at each customer."
                    : "Add a customer first, then add the people you talk to there."}
            </p>
          </div>
          {status === "ACTIVE" && canAdd ? (
            <Button onClick={startCreate}>
              <Plus aria-hidden="true" />
              Add contact
            </Button>
          ) : null}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Contact</TableHead>
              <TableHead className="hidden md:table-cell">Customer</TableHead>
              <TableHead className="hidden lg:table-cell">Phone</TableHead>
              <TableHead className="hidden xl:table-cell">Added</TableHead>
              <TableHead className="w-24 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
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
          </TableBody>
        </Table>
      )}
      {items.length > 0 ? (
        <nav
          aria-label="Contact pages"
          className="flex items-center justify-between gap-3 border-t px-4 py-3"
        >
          <span className="text-sm text-muted-foreground">
            Showing {page * CONTACTS_PAGE_SIZE + 1}-
            {page * CONTACTS_PAGE_SIZE + items.length} of {total}
          </span>
          <span className="flex gap-2">
            <Button
              variant="outline"
              disabled={page === 0}
              onClick={() => setPage(page - 1)}
            >
              Previous
            </Button>
            <Button
              variant="outline"
              disabled={page >= lastPage}
              onClick={() => setPage(page + 1)}
            >
              Next
            </Button>
          </span>
        </nav>
      ) : null}
    </Card>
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
    <TableRow>
      <TableCell className="max-w-0 min-w-40">
        <p className="truncate font-medium">{contact.name}</p>
        {contact.jobTitle ? (
          <p className="truncate text-muted-foreground">{contact.jobTitle}</p>
        ) : null}
        {contact.email ? (
          <p className="truncate text-muted-foreground">{contact.email}</p>
        ) : null}
      </TableCell>
      <TableCell className="hidden md:table-cell">
        {customerName ?? muted}
      </TableCell>
      <TableCell className="hidden lg:table-cell">
        {contact.phone || muted}
      </TableCell>
      <TableCell className="hidden text-muted-foreground xl:table-cell">
        {dateFormat.format(new Date(contact.createdAt))}
      </TableCell>
      <TableCell className="text-right">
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
            <span className="inline-flex items-center">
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
      </TableCell>
    </TableRow>
  );
}
