import type { TicketPriority, TicketStatus } from "@/lib/api/tickets";

type Tone = "brand" | "neutral" | "success" | "warning" | "danger";

/** Brand for open, amber while it is being handled (hollow when it waits on the customer), green for resolved. */
export const TICKET_STATUS_BADGE: Record<
  TicketStatus,
  { tone: Tone; appearance: "dot" | "ring" }
> = {
  OPEN: { tone: "brand", appearance: "dot" },
  IN_PROGRESS: { tone: "warning", appearance: "dot" },
  WAITING: { tone: "warning", appearance: "ring" },
  RESOLVED: { tone: "success", appearance: "dot" },
  CLOSED: { tone: "neutral", appearance: "dot" },
};

const PLAIN = "bg-transparent px-0 py-0 align-top text-sm font-normal";

/** Only the priorities that need attention get a pill; the rest is plain text, so the pills stand out. */
export const TICKET_PRIORITY_BADGE: Record<
  TicketPriority,
  { tone: Tone; className?: string }
> = {
  LOW: { tone: "neutral", className: PLAIN },
  MEDIUM: { tone: "neutral", className: PLAIN },
  HIGH: { tone: "warning" },
  URGENT: { tone: "danger" },
};
