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
  PRIORITY_TONE,
  STATUS_TONE,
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
    <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
      <div className="flex min-w-0 flex-col gap-4">
        {ticket.description ? (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm whitespace-pre-wrap">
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
        {writable ? (
          <form
            onSubmit={(e) => void send(e)}
            noValidate
            aria-label="Reply"
            className="flex flex-col gap-2 border-t pt-4"
          >
            <Label htmlFor="ticket-reply">Reply</Label>
            <Textarea
              id="ticket-reply"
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
            <div aria-live="polite" className="min-h-5">
              {draftError ? (
                <p id="ticket-reply-error" className="text-sm text-destructive">
                  {draftError}
                </p>
              ) : null}
            </div>
            {sendError ? (
              <p
                role="alert"
                className="animate-fade-up rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
              >
                {sendError}
              </p>
            ) : null}
            <div>
              <Button type="submit" loading={sending} disabled={closed}>
                Send reply
              </Button>
            </div>
          </form>
        ) : null}
      </div>
      <aside aria-label="Ticket properties" className="flex flex-col gap-4">
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Status
            </dt>
            <dd>
              {writable ? (
                <Select
                  aria-label="Status"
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
                <Badge tone={STATUS_TONE[ticket.status]}>
                  {ticketStatusLabel(ticket.status)}
                </Badge>
              )}
              {statusError ? (
                <p role="alert" className="mt-1 text-sm text-destructive">
                  {statusError}
                </p>
              ) : null}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Priority
            </dt>
            <dd>
              <Badge tone={PRIORITY_TONE[ticket.priority]}>
                {ticketPriorityLabel(ticket.priority)}
              </Badge>
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Assignee
            </dt>
            <dd>
              {ticket.assigneeEmail ?? (
                <span className="text-muted-foreground">Unassigned</span>
              )}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Customer
            </dt>
            <dd>
              {ticket.customerName ?? "-"}
              {ticket.contactName ? (
                <span className="block text-muted-foreground">
                  {ticket.contactName}
                </span>
              ) : null}
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Opened
            </dt>
            <dd>{timeFormat.format(new Date(ticket.createdAt))}</dd>
          </div>
          {ticket.closedAt ? (
            <div className="flex flex-col gap-1">
              <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Closed
              </dt>
              <dd>{timeFormat.format(new Date(ticket.closedAt))}</dd>
            </div>
          ) : null}
          {ticket.resolvedAt ? (
            <div className="flex flex-col gap-1">
              <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Resolved
              </dt>
              <dd>{timeFormat.format(new Date(ticket.resolvedAt))}</dd>
            </div>
          ) : null}
        </dl>
        {writable ? (
          <Button variant="outline" onClick={onEdit}>
            <Pencil aria-hidden="true" />
            Edit ticket
          </Button>
        ) : null}
      </aside>
    </div>
  );
}
