import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import type { Role } from "./workspaces";

export type Order = components["schemas"]["OrderResponse"];
export type OrderItem = components["schemas"]["OrderItemResponse"];
export type OrderInput = components["schemas"]["OrderRequest"];
export type OrderPage = components["schemas"]["OrderPageResponse"];
export type OrderSummary = components["schemas"]["OrderSummaryResponse"];
export type OrderStatus = Order["status"];

export const ORDERS_PAGE_SIZE = 20;

const STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: "Draft",
  PAID: "Paid",
  FULFILLED: "Fulfilled",
  CANCELLED: "Cancelled",
};
export const orderStatusLabel = (status: OrderStatus) => STATUS_LABELS[status];

/** Mirrors the backend lifecycle: FULFILLED and CANCELLED are final. The backend enforces it. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  DRAFT: ["PAID", "CANCELLED"],
  PAID: ["FULFILLED", "CANCELLED"],
  FULFILLED: [],
  CANCELLED: [],
};

/** `#1001`. */
export const orderNumber = (order: Pick<Order, "number">) => `#${order.number}`;

/** What the list is narrowed to. */
export type OrderFilters = {
  status?: OrderStatus;
  customerId: string;
  search: string;
};

export const listOrders = (
  workspaceId: string,
  filters: OrderFilters,
  page: number,
) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/orders", {
        params: {
          path: { workspaceId },
          query: {
            status: filters.status,
            customerId: filters.customerId || undefined,
            search: filters.search.trim() || undefined,
            page,
            size: ORDERS_PAGE_SIZE,
          },
        },
      }),
    "Could not load the orders",
  );

export const getOrderSummary = (workspaceId: string) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/orders/summary", {
        params: { path: { workspaceId } },
      }),
    "Could not load the order totals",
  );

export const createOrder = (workspaceId: string, body: OrderInput) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/orders", {
        params: { path: { workspaceId } },
        body,
      }),
    "Could not create the order",
  );

export const updateOrder = (
  workspaceId: string,
  orderId: string,
  body: OrderInput,
) =>
  call(
    () =>
      api.PUT("/api/workspaces/{workspaceId}/orders/{orderId}", {
        params: { path: { workspaceId, orderId } },
        body,
      }),
    "Could not save the order",
  );

export const changeOrderStatus = (
  workspaceId: string,
  orderId: string,
  status: OrderStatus,
) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/orders/{orderId}/status", {
        params: { path: { workspaceId, orderId } },
        body: { status },
      }),
    "Could not change the status",
  );

export const archiveOrder = (workspaceId: string, orderId: string) =>
  call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/orders/{orderId}", {
        params: { path: { workspaceId, orderId } },
      }),
    "Could not archive the order",
  );

/**
 * UX hint only, not authorization: whether to show the write controls. Mirrors `OrderService`
 * (Owner, Admin and Sales write; Support and Viewer read); the backend answers 403 otherwise.
 */
export const canWriteOrders = (role: Role) =>
  role === "OWNER" || role === "ADMIN" || role === "SALES";

const SHORT_DATE = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "2-digit",
});
const FULL_DATE = new Intl.DateTimeFormat("en", { dateStyle: "medium" });
/** `Dec 12` in tables. */
export const formatOrderDate = (iso: string) =>
  SHORT_DATE.format(new Date(iso));
/** `Dec 12, 2026` in the detail. */
export const formatOrderDateLong = (iso: string) =>
  FULL_DATE.format(new Date(iso));

/** Plain-language message for a failed orders call, by backend error code. */
export function orderErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  if (result.code === "customer_archived")
    return "That customer is archived. Choose another one.";
  if (result.code === "customer_not_found")
    return "That customer no longer exists.";
  if (result.code === "deal_not_found") return "That deal no longer exists.";
  if (result.code === "deal_not_won")
    return "Only a won deal can produce an order.";
  if (result.code === "order_exists_for_deal")
    return "This deal already has an order.";
  if (result.code === "order_invalid_transition")
    return "The order can't move to that status from where it is.";
  if (result.code === "order_not_editable")
    return "Only a draft order can be changed.";
  if (result.code === "order_not_archivable")
    return "Only a draft order can be archived. Cancel this one instead.";
  if (result.status === 403) return "Your role doesn't allow that.";
  if (result.status === 404) return "That order or workspace no longer exists.";
  return result.message;
}
