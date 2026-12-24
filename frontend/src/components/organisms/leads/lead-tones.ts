import type { LeadStatus } from "@/lib/api/leads";

/**
 * Brand for new, amber while someone is working on it, green for a good outcome. A lost lead is over,
 * not an error, so it stays grey.
 */
export const LEAD_STATUS_BADGE: Record<
  LeadStatus,
  { tone: "brand" | "neutral" | "success" | "warning"; appearance: "dot" }
> = {
  NEW: { tone: "brand", appearance: "dot" },
  CONTACTED: { tone: "warning", appearance: "dot" },
  QUALIFIED: { tone: "success", appearance: "dot" },
  CONVERTED: { tone: "success", appearance: "dot" },
  LOST: { tone: "neutral", appearance: "dot" },
};
