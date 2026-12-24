import { useMemo } from "react";

import { Assignee } from "@/components/molecules/assignee";
import { PersonCell } from "@/components/molecules/person-cell";
import { Badge } from "@/components/atoms/badge";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import {
  RecordCell,
  RecordHead,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import {
  TICKET_PRIORITY_BADGE,
  TICKET_STATUS_BADGE,
} from "@/components/organisms/tickets/ticket-tones";
import {
  formatUpdated,
  ticketPriorityLabel,
  ticketStatusLabel,
  type Ticket,
} from "@/lib/api/tickets";

/** Organism: the rows of the tickets page. */
export function TicketTable({
  items,
  members,
  openId,
  onOpen,
}: {
  items: Ticket[];
  /** null while loading or when the member list could not be read. */
  members: OwnerChoice[] | null;
  /** The ticket open in the side panel. */
  openId?: string;
  onOpen: (ticket: Ticket) => void;
}) {
  const assigneeEmails = useMemo(
    () => new Map((members ?? []).map((m) => [m.id, m.email])),
    [members],
  );

  /** The assignee is shown only while they are still a member, so a removed member reads as unassigned. */
  const assigneeOf = (ticket: Ticket) =>
    ticket.assigneeId &&
    (members === null || assigneeEmails.has(ticket.assigneeId))
      ? (ticket.assigneeEmail ?? assigneeEmails.get(ticket.assigneeId))
      : undefined;

  return (
    <RecordTable
      head={
        <>
          <RecordHead>Subject</RecordHead>
          <RecordHead>Priority</RecordHead>
          <RecordHead>Status</RecordHead>
          <RecordHead className="max-lg:hidden">Assignee</RecordHead>
          <RecordHead className="max-xl:hidden">Updated</RecordHead>
        </>
      }
    >
      {items.map((ticket) => (
        <RecordRow
          key={ticket.id}
          selected={ticket.id === openId}
          className="cursor-pointer max-md:grid-cols-[minmax(0,1fr)_auto]"
          // The whole row is a pointer target; the subject button inside is the keyboard one.
          onClick={() => onOpen(ticket)}
        >
          <RecordCell className="max-md:row-span-2 md:max-w-0 md:min-w-48">
            <PersonCell
              person={ticket.customerName ?? "?"}
              detail={ticket.customerName}
            >
              <button
                type="button"
                className="block w-full truncate rounded text-left outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {ticket.subject}
              </button>
            </PersonCell>
          </RecordCell>
          <RecordCell className="max-md:col-start-2 max-md:row-start-2 max-md:justify-self-end">
            <Badge {...TICKET_PRIORITY_BADGE[ticket.priority]}>
              {ticketPriorityLabel(ticket.priority)}
            </Badge>
          </RecordCell>
          <RecordCell className="max-md:col-start-2 max-md:row-start-1 max-md:justify-self-end">
            <Badge {...TICKET_STATUS_BADGE[ticket.status]}>
              {ticketStatusLabel(ticket.status)}
            </Badge>
          </RecordCell>
          <RecordCell className="max-lg:hidden">
            <Assignee email={assigneeOf(ticket)} />
          </RecordCell>
          <RecordCell className="text-muted-foreground max-xl:hidden">
            {formatUpdated(ticket.updatedAt)}
          </RecordCell>
        </RecordRow>
      ))}
    </RecordTable>
  );
}
