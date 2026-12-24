"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { TicketProperties } from "@/components/organisms/tickets/ticket-properties";
import { TicketReply } from "@/components/organisms/tickets/ticket-reply";
import {
  TicketThread,
  type Thread,
} from "@/components/organisms/tickets/ticket-thread";
import {
  addTicketMessage,
  changeTicketStatus,
  listTicketMessages,
  ticketErrorMessage,
  type Ticket,
  type TicketStatus,
} from "@/lib/api/tickets";

type TicketDetailProps = {
  workspaceId: string;
  ticket: Ticket;
  /** Whether to show the write controls; a convenience only, the backend enforces roles. */
  writable: boolean;
  /** Called after a change, so the list behind the dialog can refresh; `ticket` is the new state when it changed. */
  onChanged: (ticket?: Ticket) => void;
  onEdit: () => void;
  /** Called when the session has expired. */
  onUnauthorized: () => void;
};

/**
 * Organism: one ticket with its message thread, a status control and a reply composer. Messages are
 * append-only, so the composer is the only way to change the thread. A closed ticket takes no replies
 * until it is reopened. Failed sends keep the typed text.
 */
export function TicketDetail({
  workspaceId,
  ticket: initial,
  writable,
  onChanged,
  onEdit,
  onUnauthorized,
}: TicketDetailProps) {
  const [ticket, setTicket] = useState(initial);
  const [thread, setThread] = useState<Thread>({ kind: "loading" });
  const [sendError, setSendError] = useState<string>();
  const [statusError, setStatusError] = useState<string>();
  const [changing, setChanging] = useState(false);
  const latest = useRef(0);

  const loadThread = useCallback(async () => {
    const request = ++latest.current;
    const result = await listTicketMessages(workspaceId, initial.id);
    if (request !== latest.current) return;
    if (result.ok) setThread({ kind: "ready", messages: result.data });
    else if (result.status === 401) onUnauthorized();
    else setThread({ kind: "error", message: ticketErrorMessage(result) });
  }, [workspaceId, initial.id, onUnauthorized]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadThread();
  }, [loadThread]);

  async function changeStatus(status: TicketStatus) {
    setStatusError(undefined);
    setChanging(true);
    const result = await changeTicketStatus(workspaceId, ticket.id, status);
    setChanging(false);
    if (result.ok) {
      setTicket(result.data);
      setSendError(undefined);
      onChanged(result.data);
    } else if (result.status === 401) onUnauthorized();
    else setStatusError(ticketErrorMessage(result));
  }

  /** Sends a reply; resolves to whether it was accepted. */
  async function send(body: string) {
    setSendError(undefined);
    const result = await addTicketMessage(workspaceId, ticket.id, body);
    if (result.ok) {
      await loadThread();
      onChanged();
    } else if (result.status === 401) onUnauthorized();
    else {
      setSendError(ticketErrorMessage(result));
      if (result.code === "ticket_closed") {
        const closedNow: Ticket = { ...ticket, status: "CLOSED" };
        setTicket(closedNow);
        onChanged(closedNow);
      }
    }
    return result.ok;
  }

  const closed = ticket.status === "CLOSED";

  return (
    <div className="flex flex-1 flex-col gap-5 text-sm">
      <TicketProperties
        ticket={ticket}
        writable={writable}
        changing={changing}
        error={statusError}
        onStatus={(status) => void changeStatus(status)}
        onEdit={onEdit}
      />
      <div className="flex flex-col gap-5 border-t pt-5">
        {ticket.description ? (
          <p className="rounded-lg bg-muted px-3 py-2 whitespace-pre-wrap wrap-anywhere">
            {ticket.description}
          </p>
        ) : null}
        <TicketThread
          thread={thread}
          canReply={writable && !closed}
          onRetry={() => void loadThread()}
        />
      </div>
      {writable ? (
        <TicketReply closed={closed} error={sendError} onSend={send} />
      ) : null}
    </div>
  );
}
