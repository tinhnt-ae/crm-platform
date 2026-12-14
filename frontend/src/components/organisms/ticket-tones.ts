import type { TicketPriority, TicketStatus } from "@/lib/api/tickets";

type Tone = "brand" | "neutral" | "success" | "warning" | "danger";

/** Brand for open, warning for in progress or waiting, success for resolved, plain for closed. */
export const STATUS_TONE: Record<TicketStatus, Tone> = {
  OPEN: "brand",
  IN_PROGRESS: "warning",
  WAITING: "warning",
  RESOLVED: "success",
  CLOSED: "neutral",
};

/** Urgent is danger and High is warning, as in docs/design/DESIGN.md. */
export const PRIORITY_TONE: Record<TicketPriority, Tone> = {
  LOW: "neutral",
  MEDIUM: "neutral",
  HIGH: "warning",
  URGENT: "danger",
};
