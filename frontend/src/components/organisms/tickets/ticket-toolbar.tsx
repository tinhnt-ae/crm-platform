import { cn } from "cn";

import { Input } from "@/components/atoms/input";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import { FILTER, RecordListToolbar } from "@/components/molecules/record-list";
import type { TicketList } from "@/components/organisms/tickets/use-ticket-list";
import {
  TICKET_PRIORITIES,
  ticketPriorityLabel,
  UNASSIGNED,
  type TicketPage,
  type TicketPriority,
} from "@/lib/api/tickets";

/** Organism: the status tabs, search box and filters of the tickets page. */
export function TicketToolbar({
  list,
  counts,
  narrow,
}: {
  list: TicketList;
  counts: TicketPage["counts"];
  /** Runs a change of filter and goes back to the first page. */
  narrow: (change: () => void) => void;
}) {
  const {
    customers,
    tab,
    setTab,
    priority,
    setPriority,
    assignee,
    setAssignee,
    customerId,
    setCustomerId,
    searchText,
    setSearchText,
  } = list;
  const assigneeOptions = list.members ?? [];
  return (
    <RecordListToolbar
      tabs={
        <SegmentedControl
          variant="underline"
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
      }
    >
      <Input
        type="search"
        aria-label="Search tickets"
        placeholder="Search tickets"
        className={cn(FILTER, "md:w-48")}
        value={searchText}
        onChange={(e) => setSearchText(e.target.value)}
      />
      <Select
        aria-label="Filter by priority"
        className={cn(FILTER, "md:w-40")}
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
        className={cn(FILTER, "md:w-44")}
        value={assignee}
        onChange={(e) => narrow(() => setAssignee(e.target.value))}
      >
        <option value="">All assignees</option>
        <option value={UNASSIGNED}>Unassigned</option>
        {assigneeOptions.map((a) => (
          <option key={a.id} value={a.id}>
            {a.email}
          </option>
        ))}
      </Select>
      <Select
        aria-label="Filter by customer"
        className={cn(FILTER, "md:w-44")}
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
    </RecordListToolbar>
  );
}
