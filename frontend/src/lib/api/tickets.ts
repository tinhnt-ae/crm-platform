import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import type { Role } from "./workspaces";

export type Ticket = components["schemas"]["TicketResponse"];
export type TicketInput = components["schemas"]["TicketRequest"];
export type TicketPage = components["schemas"]["TicketPageResponse"];
export type TicketMessage = components["schemas"]["TicketMessageResponse"];
export type TicketStatus = Ticket["status"];
export type TicketPriority = Ticket["priority"];

export const TICKETS_PAGE_SIZE = 20;

/** Lifecycle order, as the tabs and the status picker show it. */
export const TICKET_STATUSES: TicketStatus[] = [
  "OPEN",
  "IN_PROGRESS",
  "WAITING",
  "RESOLVED",
  "CLOSED",
];
export const TICKET_PRIORITIES: TicketPriority[] = [
  "LOW",
  "MEDIUM",
  "HIGH",
  "URGENT",
];

const STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: "Open",
  IN_PROGRESS: "In progress",
  WAITING: "Waiting",
  RESOLVED: "Resolved",
  CLOSED: "Closed",
};
const PRIORITY_LABELS: Record<TicketPriority, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
  URGENT: "Urgent",
};
export const ticketStatusLabel = (status: TicketStatus) =>
  STATUS_LABELS[status];
export const ticketPriorityLabel = (priority: TicketPriority) =>
  PRIORITY_LABELS[priority];

/** What the list is narrowed to. `assignee` is a user id, "unassigned" or "" for anyone. */
export type TicketFilters = {
  status?: TicketStatus;
  priority?: TicketPriority;
  assignee: string;
  customerId: string;
  search: string;
};

export const UNASSIGNED = "unassigned";

export const listTickets = (
  workspaceId: string,
  filters: TicketFilters,
  page: number,
) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/tickets", {
        params: {
          path: { workspaceId },
          query: {
            status: filters.status,
            priority: filters.priority,
            assigneeId:
              filters.assignee && filters.assignee !== UNASSIGNED
                ? filters.assignee
                : undefined,
            unassigned: filters.assignee === UNASSIGNED ? true : undefined,
            customerId: filters.customerId || undefined,
            search: filters.search.trim() || undefined,
            page,
            size: TICKETS_PAGE_SIZE,
          },
        },
      }),
    "Could not load the tickets",
  );

export const createTicket = (workspaceId: string, body: TicketInput) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/tickets", {
        params: { path: { workspaceId } },
        body,
      }),
    "Could not open the ticket",
  );

export const updateTicket = (
  workspaceId: string,
  ticketId: string,
  body: TicketInput,
) =>
  call(
    () =>
      api.PUT("/api/workspaces/{workspaceId}/tickets/{ticketId}", {
        params: { path: { workspaceId, ticketId } },
        body,
      }),
    "Could not save the ticket",
  );

export const changeTicketStatus = (
  workspaceId: string,
  ticketId: string,
  status: TicketStatus,
) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/tickets/{ticketId}/status", {
        params: { path: { workspaceId, ticketId } },
        body: { status },
      }),
    "Could not change the status",
  );

export const archiveTicket = (workspaceId: string, ticketId: string) =>
  call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/tickets/{ticketId}", {
        params: { path: { workspaceId, ticketId } },
      }),
    "Could not archive the ticket",
  );

export const listTicketMessages = (workspaceId: string, ticketId: string) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/tickets/{ticketId}/messages", {
        params: { path: { workspaceId, ticketId } },
      }),
    "Could not load the messages",
  );

export const addTicketMessage = (
  workspaceId: string,
  ticketId: string,
  body: string,
) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/tickets/{ticketId}/messages", {
        params: { path: { workspaceId, ticketId } },
        body: { body },
      }),
    "Could not send the message",
  );

/**
 * UX hint only, not authorization: whether to show the write controls. Mirrors `TicketService`
 * (every role but Viewer may write); the backend answers 403 otherwise.
 */
export const canWriteTickets = (role: Role) => role !== "VIEWER";

const RELATIVE = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const SHORT_DATE = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["day", 86_400_000],
  ["hour", 3_600_000],
  ["minute", 60_000],
];

/** `12 minutes ago`, `yesterday`; a plain date after a week. */
export function formatUpdated(iso: string, now: number = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  if (-diff > 7 * 86_400_000) return SHORT_DATE.format(new Date(iso));
  for (const [unit, size] of UNITS) {
    if (Math.abs(diff) >= size)
      return RELATIVE.format(Math.round(diff / size), unit);
  }
  return "just now";
}

/** Plain-language message for a failed tickets call, by backend error code. */
export function ticketErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  if (result.code === "customer_archived")
    return "That customer is archived. Choose another one.";
  if (result.code === "customer_not_found")
    return "That customer no longer exists.";
  if (result.code === "contact_not_found")
    return "That contact doesn't belong to the chosen customer.";
  if (result.code === "assignee_not_found")
    return "That assignee is no longer a member of this workspace.";
  if (result.code === "ticket_closed")
    return "This ticket is closed. Reopen it to reply.";
  if (result.status === 403) return "Your role doesn't allow that.";
  if (result.status === 404)
    return "That ticket or workspace no longer exists.";
  return result.message;
}
