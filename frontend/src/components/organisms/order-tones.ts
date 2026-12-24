import type { OrderStatus } from "@/lib/api/orders";

type StatusBadge = {
  tone: "neutral" | "success" | "warning";
  appearance: "dot" | "ring";
};

/**
 * How a status looks in the list and in the detail. Amber marks the one that waits for the team (paid,
 * not yet fulfilled); finished and cancelled orders stay quiet.
 */
export const ORDER_STATUS_BADGE: Record<OrderStatus, StatusBadge> = {
  DRAFT: { tone: "neutral", appearance: "ring" },
  PAID: { tone: "warning", appearance: "dot" },
  FULFILLED: { tone: "success", appearance: "dot" },
  CANCELLED: { tone: "neutral", appearance: "dot" },
};
