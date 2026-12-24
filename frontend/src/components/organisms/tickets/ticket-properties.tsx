import { Pencil } from "lucide-react";

import { PersonName } from "@/components/molecules/person-cell";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Select } from "@/components/atoms/select";
import { timeFormat } from "@/components/organisms/tickets/ticket-time";
import {
  TICKET_STATUSES,
  ticketPriorityLabel,
  ticketStatusLabel,
  type Ticket,
  type TicketStatus,
} from "@/lib/api/tickets";
import {
  TICKET_PRIORITY_BADGE,
  TICKET_STATUS_BADGE,
} from "@/components/organisms/tickets/ticket-tones";

/** Organism: the fields of a ticket, with its status control and the way to edit it. */
export function TicketProperties({
  ticket,
  writable,
  changing,
  error,
  onStatus,
  onEdit,
}: {
  ticket: Ticket;
  writable: boolean;
  /** A status change is on its way. */
  changing: boolean;
  /** Why the last status change was refused. */
  error?: string;
  onStatus: (status: TicketStatus) => void;
  onEdit: () => void;
}) {
  return (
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
              onChange={(e) => onStatus(e.target.value as TicketStatus)}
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
        {error ? (
          <p role="alert" className="mt-1 animate-fade-in text-destructive">
            {error}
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
        {ticket.assigneeEmail ? (
          <PersonName name={ticket.assigneeEmail} />
        ) : (
          <span className="text-muted-foreground">Unassigned</span>
        )}
      </dd>
      <dt>Customer</dt>
      <dd>
        <PersonName name={ticket.customerName ?? "Customer"} />

        {ticket.contactName ? (
          <span className="block pl-8 text-muted-foreground">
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
  );
}
