import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import type {
  TicketContactChoice,
  TicketCustomerChoice,
} from "@/components/molecules/ticket-form";
import type { TicketList } from "@/components/organisms/tickets/use-ticket-list";
import type { ApiResult } from "@/lib/api/call";
import { listContacts } from "@/lib/api/contacts";
import {
  archiveTicket,
  canWriteTickets,
  createTicket,
  ticketErrorMessage,
  updateTicket,
  type Ticket,
  type TicketInput,
} from "@/lib/api/tickets";
import type { Workspace } from "@/lib/api/workspaces";

type Mode =
  | { kind: "idle" }
  | { kind: "create" }
  | { kind: "view"; id: string }
  | { kind: "edit"; id: string };

/** The dialog of the tickets page: which ticket it shows, and what saving and archiving do. */
export function useTicketDialog(workspace: Workspace, list: TicketList) {
  const router = useRouter();
  const { customers, load, setNotice } = list;
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends.
  const [open, setOpen] = useState(false);
  // The ticket shown in the dialog, kept while the list behind it refreshes.
  const [current, setCurrent] = useState<Ticket>();

  const loadContacts = useCallback(
    async (id: string): Promise<TicketContactChoice[] | null> => {
      const result = await listContacts(workspace.id, "ACTIVE", id, 0);
      return result.ok
        ? result.data.items.map((c) => ({ id: c.id, name: c.name }))
        : null;
    },
    [workspace.id],
  );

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

  function reset() {
    setOpen(false);
    setMode({ kind: "idle" });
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

  return {
    mode,
    setMode,
    setOpen,
    current,
    setCurrent,
    customerChoices,
    loadContacts,
    writable: canWriteTickets(workspace.role),
    dialogOpen:
      open && mode.kind !== "idle" && (mode.kind === "create" || !!current),
    save,
    archive,
    reset,
    startCreate,
    view,
  };
}

export type TicketDialogState = ReturnType<typeof useTicketDialog>;
