"use client";

import { AlertCircle, LifeBuoy, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent, CardTitle } from "@/components/atoms/card";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Input } from "@/components/atoms/input";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import {
  TicketForm,
  type TicketContactChoice,
  type TicketCustomerChoice,
} from "@/components/molecules/ticket-form";
import { TicketDetail } from "@/components/organisms/ticket-detail";
import {
  PRIORITY_TONE,
  STATUS_TONE,
} from "@/components/organisms/ticket-tones";
import type { ApiResult } from "@/lib/api/call";
import { listContacts, listCustomerChoices } from "@/lib/api/contacts";
import type { CustomerChoice } from "@/lib/api/contacts";
import { listMembers } from "@/lib/api/members";
import {
  archiveTicket,
  canWriteTickets,
  createTicket,
  formatUpdated,
  listTickets,
  TICKET_PRIORITIES,
  TICKETS_PAGE_SIZE,
  ticketErrorMessage,
  ticketPriorityLabel,
  ticketStatusLabel,
  UNASSIGNED,
  updateTicket,
  type Ticket,
  type TicketInput,
  type TicketPage,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/api/tickets";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: TicketPage };

type Mode =
  | { kind: "idle" }
  | { kind: "create" }
  | { kind: "view"; id: string }
  | { kind: "edit"; id: string };

type StatusTab = "ALL" | TicketStatus;

/**
 * Organism: the support tickets of a workspace with status tabs, search and priority, assignee and
 * customer filters. A row opens the ticket with its message thread; create and edit use a dialog. Write
 * controls are a convenience for roles that may write; the backend enforces every action, so a
 * refused one just reports the error.
 */
export function WorkspaceTickets({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  // null while loading or when the member list could not be read.
  const [members, setMembers] = useState<OwnerChoice[] | null>(null);
  const [customers, setCustomers] = useState<CustomerChoice[]>([]);
  const [tab, setTab] = useState<StatusTab>("ALL");
  const [priority, setPriority] = useState<TicketPriority | "">("");
  const [assignee, setAssignee] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends.
  const [open, setOpen] = useState(false);
  // The ticket shown in the dialog, kept while the list behind it refreshes.
  const [current, setCurrent] = useState<Ticket>();
  const [notice, setNotice] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);
  const writable = canWriteTickets(workspace.role);
  const assigneeEmails = useMemo(
    () => new Map((members ?? []).map((m) => [m.id, m.email])),
    [members],
  );

  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (silent) setRefreshing(true);
      else setState({ kind: "loading" });
      const result = await listTickets(
        workspace.id,
        {
          status: tab === "ALL" ? undefined : tab,
          priority: priority || undefined,
          assignee,
          customerId,
          search,
        },
        page,
      );
      if (request !== latest.current) return;
      setRefreshing(false);
      if (result.ok) {
        const { items, total } = result.data;
        if (items.length === 0 && total > 0 && page > 0) {
          // The last page emptied: step back to the new last page.
          setPage(Math.ceil(total / TICKETS_PAGE_SIZE) - 1);
          return;
        }
        setState({ kind: "ready", data: result.data });
      } else if (result.status === 401) {
        router.replace("/login");
      } else if (silent) {
        setNotice(ticketErrorMessage(result));
      } else {
        setState({ kind: "error", message: ticketErrorMessage(result) });
      }
    },
    [workspace.id, tab, priority, assignee, customerId, search, page, router],
  );

  // The first load shows skeletons; later ones keep the toolbar (and the search focus) in place.
  const loaded = useRef(false);
  useEffect(() => {
    void load(loaded.current);
    loaded.current = true;
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    void listMembers(workspace.id).then((result) => {
      if (cancelled) return;
      setMembers(
        result.ok
          ? result.data.map((m) => ({ id: m.userId, email: m.email }))
          : null,
      );
    });
    void listCustomerChoices(workspace.id).then((result) => {
      if (!cancelled && result.ok) setCustomers(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [workspace.id]);

  const loadContacts = useCallback(
    async (id: string): Promise<TicketContactChoice[] | null> => {
      const result = await listContacts(workspace.id, "ACTIVE", id, 0);
      return result.ok
        ? result.data.items.map((c) => ({ id: c.id, name: c.name }))
        : null;
    },
    [workspace.id],
  );

  // Typing in the search box applies after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchText.trim();
      if (next === search) return;
      setSearch(next);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText, search]);

  /** Customers offered in the form; the ticket's own customer stays selectable even if it was archived. */
  const customerChoices = useMemo<TicketCustomerChoice[]>(() => {
    const active = customers
      .filter((c) => !c.archived)
      .map((c) => ({ id: c.id, name: c.name }));
    if (!current || active.some((c) => c.id === current.customerId))
      return active;
    return [
      { id: current.customerId, name: current.customerName ?? "Customer" },
      ...active,
    ];
  }, [customers, current]);

  /** Returns a message for a failure, or refreshes the list after a success. */
  async function settle<T>(result: ApiResult<T>) {
    if (result.ok) {
      setNotice(undefined);
      await load(true);
      return undefined;
    }
    if (result.status === 401) {
      router.replace("/login");
      return undefined;
    }
    return ticketErrorMessage(result);
  }

  async function save(input: TicketInput) {
    const editing = mode.kind === "edit" ? mode.id : undefined;
    const result = editing
      ? await updateTicket(workspace.id, editing, input)
      : await createTicket(workspace.id, input);
    const failure = await settle(result);
    if (!failure && result.ok) {
      if (editing) {
        // Back to the ticket, with the saved values.
        setCurrent(result.data);
        setMode({ kind: "view", id: editing });
      } else setOpen(false);
    }
    return failure;
  }

  async function archive() {
    if (mode.kind !== "edit") return undefined;
    const failure = await settle(await archiveTicket(workspace.id, mode.id));
    if (!failure) setOpen(false);
    return failure;
  }

  function narrow(change: () => void) {
    change();
    setPage(0);
    setOpen(false);
    setMode({ kind: "idle" });
    setNotice(undefined);
  }

  function startCreate() {
    setCurrent(undefined);
    setMode({ kind: "create" });
    setOpen(true);
  }

  function view(ticket: Ticket) {
    setCurrent(ticket);
    setMode({ kind: "view", id: ticket.id });
    setOpen(true);
  }

  const heading = (subtitle?: string) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <CardTitle className="text-base">
        <h3>All tickets</h3>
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
          aria-label="Loading tickets"
          className="flex flex-col divide-y"
        >
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-4 px-4 py-4">
              <Skeleton className="h-4 w-48 max-w-full" />
              <Skeleton className="hidden h-4 w-24 md:block" />
              <Skeleton className="ml-auto hidden h-4 w-40 lg:block" />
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

  const { items, total, counts } = state.data;
  const lastPage = Math.max(0, Math.ceil(total / TICKETS_PAGE_SIZE) - 1);
  const filtered =
    priority !== "" || assignee !== "" || customerId !== "" || search !== "";
  const assigneeOptions = members ?? [];
  const dialogOpen =
    open && mode.kind !== "idle" && (mode.kind === "create" || !!current);

  /** The assignee is shown only while they are still a member, so a removed member reads as unassigned. */
  const assigneeOf = (ticket: Ticket) =>
    ticket.assigneeId &&
    (members === null || assigneeEmails.has(ticket.assigneeId))
      ? (ticket.assigneeEmail ?? assigneeEmails.get(ticket.assigneeId))
      : undefined;

  const title =
    mode.kind === "create"
      ? "Open a ticket"
      : mode.kind === "edit"
        ? "Edit ticket"
        : (current?.subject ?? "Ticket");

  return (
    <Card animate className="w-full gap-0 py-0" aria-busy={refreshing}>
      <div className="flex flex-wrap items-center gap-3 border-b p-4">
        {heading(
          `${counts.all} ${counts.all === 1 ? "ticket" : "tickets"} in ${workspace.name}`,
        )}
        <div className="ml-auto flex flex-wrap items-center gap-3">
          {writable ? (
            <Button onClick={startCreate}>
              <Plus aria-hidden="true" />
              New ticket
            </Button>
          ) : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-b p-4">
        <SegmentedControl
          label="Ticket status"
          value={tab}
          options={[
            { value: "ALL", label: "All", count: counts.all },
            { value: "OPEN", label: "Open", count: counts.open },
            {
              value: "IN_PROGRESS",
              label: "In progress",
              count: counts.inProgress,
            },
            { value: "WAITING", label: "Waiting", count: counts.waiting },
            { value: "RESOLVED", label: "Resolved", count: counts.resolved },
            { value: "CLOSED", label: "Closed", count: counts.closed },
          ]}
          onChange={(next) => narrow(() => setTab(next))}
        />
        <div className="ml-auto flex flex-wrap items-center gap-3">
          <Input
            type="search"
            aria-label="Search tickets"
            placeholder="Search tickets"
            className="h-8 w-48 text-sm"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <Select
            aria-label="Filter by priority"
            className="h-8 w-40 text-sm"
            value={priority}
            onChange={(e) =>
              narrow(() => setPriority(e.target.value as TicketPriority | ""))
            }
          >
            <option value="">All priorities</option>
            {TICKET_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {ticketPriorityLabel(p)}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by assignee"
            className="h-8 w-44 text-sm"
            value={assignee}
            onChange={(e) => narrow(() => setAssignee(e.target.value))}
          >
            <option value="">Anyone</option>
            <option value={UNASSIGNED}>Unassigned</option>
            {assigneeOptions.map((a) => (
              <option key={a.id} value={a.id}>
                {a.email}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by customer"
            className="h-8 w-44 text-sm"
            value={customerId}
            onChange={(e) => narrow(() => setCustomerId(e.target.value))}
          >
            <option value="">All customers</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </Select>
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
        open={dialogOpen}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) {
            setMode({ kind: "idle" });
            setCurrent(undefined);
          }
        }}
      >
        <DialogContent
          title={title}
          className={mode.kind === "view" ? "max-w-4xl" : undefined}
          description={
            mode.kind === "create"
              ? "Log a customer's question or problem. Only the subject and customer are required."
              : mode.kind === "view" && current
                ? `${current.customerName ?? "Customer"} · opened ${formatUpdated(current.createdAt)}`
                : undefined
          }
        >
          {mode.kind === "create" ? (
            <TicketForm
              label="Open a ticket"
              submitLabel="Open ticket"
              customers={customerChoices}
              assignees={assigneeOptions}
              loadContacts={loadContacts}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" && current ? (
            <TicketForm
              key={current.id}
              label="Edit ticket"
              submitLabel="Save ticket"
              customers={customerChoices}
              assignees={assigneeOptions}
              loadContacts={loadContacts}
              initial={{
                subject: current.subject,
                description: current.description,
                customerId: current.customerId,
                contactId: current.contactId,
                assigneeId: current.assigneeId,
                priority: current.priority,
              }}
              onSubmit={save}
              onArchive={archive}
              onCancel={() => setMode({ kind: "view", id: current.id })}
            />
          ) : null}
          {mode.kind === "view" && current ? (
            <TicketDetail
              key={current.id}
              workspaceId={workspace.id}
              ticket={current}
              writable={writable}
              onChanged={(updated) => {
                if (updated) setCurrent(updated);
                void load(true);
              }}
              onEdit={() => setMode({ kind: "edit", id: current.id })}
              onUnauthorized={() => router.replace("/login")}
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
            <LifeBuoy className="size-5" />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-base font-medium">
              {filtered || tab !== "ALL"
                ? "No matching tickets"
                : "No tickets yet"}
            </p>
            <p className="max-w-xs text-sm text-muted-foreground">
              {filtered || tab !== "ALL"
                ? "Try a different search, filter or status."
                : "Open a ticket when a customer reports a problem or asks a question."}
            </p>
          </div>
          {!filtered && tab === "ALL" && writable ? (
            <Button onClick={startCreate}>
              <Plus aria-hidden="true" />
              New ticket
            </Button>
          ) : null}
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Subject</TableHead>
              <TableHead className="hidden md:table-cell">Priority</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden lg:table-cell">Assignee</TableHead>
              <TableHead className="hidden xl:table-cell">Updated</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((ticket) => (
              <TableRow key={ticket.id}>
                <TableCell className="max-w-0 min-w-48">
                  <button
                    type="button"
                    onClick={() => view(ticket)}
                    className="block w-full truncate rounded text-left font-medium outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {ticket.subject}
                  </button>
                  <p className="truncate text-muted-foreground">
                    {ticket.customerName}
                  </p>
                </TableCell>
                <TableCell className="hidden md:table-cell">
                  <Badge tone={PRIORITY_TONE[ticket.priority]}>
                    {ticketPriorityLabel(ticket.priority)}
                  </Badge>
                </TableCell>
                <TableCell>
                  <Badge tone={STATUS_TONE[ticket.status]}>
                    {ticketStatusLabel(ticket.status)}
                  </Badge>
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  {assigneeOf(ticket) ?? (
                    <span className="text-muted-foreground">Unassigned</span>
                  )}
                </TableCell>
                <TableCell className="hidden text-muted-foreground xl:table-cell">
                  {formatUpdated(ticket.updatedAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {items.length > 0 ? (
        <nav
          aria-label="Ticket pages"
          className="flex items-center justify-between gap-3 border-t px-4 py-3"
        >
          <span className="text-sm text-muted-foreground">
            Showing {page * TICKETS_PAGE_SIZE + 1}-
            {page * TICKETS_PAGE_SIZE + items.length} of {total}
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
