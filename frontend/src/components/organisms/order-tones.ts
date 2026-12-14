import type { OrderStatus } from "@/lib/api/orders";

type Tone = "brand" | "neutral" | "success" | "warning" | "danger";

/** As in docs/design/09-orders.html: plain for draft, success for paid, brand for fulfilled, danger for cancelled. */
export const ORDER_STATUS_TONE: Record<OrderStatus, Tone> = {
  DRAFT: "neutral",
  PAID: "success",
  FULFILLED: "brand",
  CANCELLED: "danger",
};
