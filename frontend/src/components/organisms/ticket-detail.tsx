"use client";

import { Pencil } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Label } from "@/components/atoms/label";
import { Select } from "@/components/atoms/select";
import { Skeleton } from "@/components/atoms/skeleton";
import { Textarea } from "@/components/atoms/textarea";
import {
  addTicketMessage,
  changeTicketStatus,
  listTicketMessages,
  TICKET_STATUSES,
  ticketErrorMessage,
  ticketPriorityLabel,
  ticketStatusLabel,
  type Ticket,
  type TicketMessage,
  type TicketStatus,
} from "@/lib/api/tickets";
import { validateTicketMessage } from "@/lib/validation";
import {
  TICKET_PRIORITY_BADGE,
  TICKET_STATUS_BADGE,
} from "@/components/organisms/ticket-tones";

const timeFormat = new Intl.DateTimeFormat("en", {
  dateStyle: "medium",
  timeStyle: "short",
});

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

type Thread =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; messages: TicketMessage[] };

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
  const [draft, setDraft] = useState("");
  const [draftError, setDraftError] = useState<string>();
  const [sendError, setSendError] = useState<string>();
  const [statusError, setStatusError] = useState<string>();
  const [sending, setSending] = useState(false);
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

  async function send(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = validateTicketMessage(draft);
    setDraftError(problem);
    if (problem) return;
    setSendError(undefined);
    setSending(true);
    const result = await addTicketMessage(workspaceId, ticket.id, draft);
    setSending(false);
    if (result.ok) {
      setDraft("");
      await loadThread();
      onChanged();
    } else if (result.status === 401) onUnauthorized();
    else {
      // The text stays in the composer so nothing typed is lost.
      setSendError(ticketErrorMessage(result));
      if (result.code === "ticket_closed") {
        const closedNow: Ticket = { ...ticket, status: "CLOSED" };
        setTicket(closedNow);
        onChanged(closedNow);
      }
    }
  }

  const closed = ticket.status === "CLOSED";

  return (
    <div className="flex flex-1 flex-col gap-5 text-sm">
      <dl
        aria-label="Ticket properties"
        className="grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-y-2 [&>dt]:self-start [&>dt]:text-muted-foreground"
      >
        <dt className="leading-8 max-md:leading-10">Status</dt>
        <dd>
          <div className="flex min-h-8 items-center justify-between gap-3">
            {writable ? (
              <Select
                aria-label="Status"
                className="h-8 w-40 rounded-md max-md:h-10 md:text-sm"
                value={ticket.status}
                disabled={changing}
                onChange={(e) =>
                  void changeStatus(e.target.value as TicketStatus)
                }
              >
                {TICKET_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {ticketStatusLabel(s)}
                  </option>
                ))}
              </Select>
            ) : (
              <Badge {...TICKET_STATUS_BADGE[ticket.status]}>
                {ticketStatusLabel(ticket.status)}
              </Badge>
            )}
            {writable ? (
              <Button variant="outline" onClick={onEdit}>
                <Pencil aria-hidden="true" className="max-md:hidden" />
                Edit ticket
              </Button>
            ) : null}
          </div>
          {statusError ? (
            <p role="alert" className="mt-1 text-destructive">
              {statusError}
            </p>
          ) : null}
        </dd>
        <dt>Priority</dt>
        <dd>
          <Badge {...TICKET_PRIORITY_BADGE[ticket.priority]}>
            {ticketPriorityLabel(ticket.priority)}
          </Badge>
        </dd>
        <dt>Assignee</dt>
        <dd className="wrap-anywhere">
          {ticket.assigneeEmail ?? (
            <span className="text-muted-foreground">Unassigned</span>
          )}
        </dd>
        <dt>Customer</dt>
        <dd>
          {ticket.customerName ?? "-"}
          {ticket.contactName ? (
            <span className="block text-muted-foreground">
              {ticket.contactName}
            </span>
          ) : null}
        </dd>
        <dt>Opened</dt>
        <dd>{timeFormat.format(new Date(ticket.createdAt))}</dd>
        {ticket.resolvedAt ? (
          <>
            <dt>Resolved</dt>
            <dd>{timeFormat.format(new Date(ticket.resolvedAt))}</dd>
          </>
        ) : null}
        {ticket.closedAt ? (
          <>
            <dt>Closed</dt>
            <dd>{timeFormat.format(new Date(ticket.closedAt))}</dd>
          </>
        ) : null}
      </dl>
      <div className="flex flex-col gap-5 border-t pt-5">
        {ticket.description ? (
          <p className="rounded-lg bg-muted px-3 py-2 whitespace-pre-wrap wrap-anywhere">
            {ticket.description}
          </p>
        ) : null}
        {thread.kind === "loading" ? (
          <div
            role="status"
            aria-label="Loading messages"
            className="flex flex-col gap-3"
          >
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : null}
        {thread.kind === "error" ? (
          <div className="flex flex-col items-start gap-3">
            <p role="alert" className="text-sm text-destructive">
              {thread.message}
            </p>
            <Button variant="outline" onClick={() => void loadThread()}>
              Retry
            </Button>
          </div>
        ) : null}
        {thread.kind === "ready" ? (
          thread.messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No messages yet.
              {writable && !closed ? " Write the first reply below." : ""}
            </p>
          ) : (
            <ol aria-label="Messages" className="flex flex-col gap-4">
              {thread.messages.map((m) => (
                <li key={m.id} className="flex gap-3">
                  <Avatar name={m.authorEmail ?? "?"} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                      <span className="font-medium">
                        {m.authorEmail ?? "Former member"}
                      </span>
                      <time
                        dateTime={m.createdAt}
                        className="text-xs text-muted-foreground"
                      >
                        {timeFormat.format(new Date(m.createdAt))}
                      </time>
                    </p>
                    <p className="text-sm break-words whitespace-pre-wrap">
                      {m.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )
        ) : null}
      </div>
      {writable ? (
        <form
          onSubmit={(e) => void send(e)}
          noValidate
          aria-label="Reply"
          className="-mx-5 mt-auto -mb-5 flex flex-col gap-2 border-t bg-card px-5 pt-3 pb-4 md:sticky md:-bottom-5"
        >
          <Label htmlFor="ticket-reply">Reply</Label>
          <Textarea
            id="ticket-reply"
            className="min-h-18 md:text-sm"
            value={draft}
            disabled={closed}
            placeholder={
              closed ? "Reopen the ticket to reply" : "Write your reply"
            }
            aria-invalid={draftError ? true : undefined}
            aria-describedby={draftError ? "ticket-reply-error" : undefined}
            onChange={(e) => {
              setDraft(e.target.value);
              if (draftError && !validateTicketMessage(e.target.value))
                setDraftError(undefined);
            }}
          />
          {sendError ? (
            <p
              role="alert"
              className="animate-fade-in rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
            >
              {sendError}
            </p>
          ) : null}
          <div className="flex items-start justify-between gap-3">
            <div aria-live="polite" className="min-h-5">
              {draftError ? (
                <p id="ticket-reply-error" className="text-sm text-destructive">
                  {draftError}
                </p>
              ) : null}
            </div>
            <Button type="submit" size="md" loading={sending} disabled={closed}>
              Send reply
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
