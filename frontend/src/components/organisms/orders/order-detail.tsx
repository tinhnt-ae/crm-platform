"use client";

import { useState } from "react";

import { PersonName } from "@/components/molecules/person-cell";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { ORDER_STATUS_BADGE } from "@/components/organisms/orders/order-tones";
import { formatMoney } from "@/lib/api/deals";
import {
  changeOrderStatus,
  formatOrderDateLong,
  NEXT_STATUSES,
  orderErrorMessage,
  orderStatusLabel,
  type Order,
  type OrderStatus,
} from "@/lib/api/orders";

type OrderDetailProps = {
  workspaceId: string;
  order: Order;
  /** Whether to show the write controls; a convenience only, the backend enforces roles. */
  writable: boolean;
  /** Called after a status change, with the new state, so the list behind the dialog can refresh. */
  onChanged: (order: Order) => void;
  onEdit: () => void;
  /** Called when the session has expired. */
  onUnauthorized: () => void;
};

const ACTION_LABEL: Record<OrderStatus, string> = {
  DRAFT: "Back to draft",
  PAID: "Mark as paid",
  FULFILLED: "Mark as fulfilled",
  CANCELLED: "Cancel order",
};

/**
 * Organism: one order with its items and the totals the server computed. A draft can be edited; the
 * status moves along the allowed steps only. Cancelling asks for a second click.
 */
export function OrderDetail({
  workspaceId,
  order: initial,
  writable,
  onChanged,
  onEdit,
  onUnauthorized,
}: OrderDetailProps) {
  const [order, setOrder] = useState(initial);
  const [changing, setChanging] = useState<OrderStatus>();
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [error, setError] = useState<string>();

  async function move(status: OrderStatus) {
    setError(undefined);
    setChanging(status);
    const result = await changeOrderStatus(workspaceId, order.id, status);
    setChanging(undefined);
    setConfirmCancel(false);
    if (result.ok) {
      setOrder(result.data);
      onChanged(result.data);
    } else if (result.status === 401) onUnauthorized();
    else setError(orderErrorMessage(result));
  }

  const next = NEXT_STATUSES[order.status];
  const draft = order.status === "DRAFT";

  return (
    <div className="flex flex-1 flex-col gap-5 text-sm">
      <div className="flex flex-col gap-1">
        <p className="text-3xl leading-9 font-semibold tracking-tight tabular-nums">
          <span className="sr-only">Order total </span>
          {formatMoney(order.total)}
        </p>
        <Badge
          key={order.status}
          className="animate-fade-in"
          {...ORDER_STATUS_BADGE[order.status]}
        >
          <span className="sr-only">Status: </span>
          {orderStatusLabel(order.status)}
        </Badge>
      </div>
      <ul aria-label="Order items" className="flex flex-col divide-y border-y">
        {order.items.map((item) => (
          <li
            key={item.id}
            className="flex items-baseline justify-between gap-4 py-2.5"
          >
            <span className="flex min-w-0 flex-col">
              <span className="wrap-anywhere">{item.productName}</span>
              <span className="text-[13px] text-muted-foreground tabular-nums">
                {item.quantity} × {formatMoney(item.unitPrice)}
              </span>
            </span>
            <span className="font-medium tabular-nums">
              {formatMoney(item.lineTotal)}
            </span>
          </li>
        ))}
      </ul>
      {order.notes ? (
        <p className="rounded-lg bg-muted px-3 py-2 whitespace-pre-wrap wrap-anywhere">
          {order.notes}
        </p>
      ) : null}
      <dl
        aria-label="Order properties"
        className="grid grid-cols-[8.5rem_minmax(0,1fr)] gap-y-2 [&>dt]:text-muted-foreground"
      >
        <dt>Customer</dt>
        <dd>
          <PersonName name={order.customerName ?? "Customer"} />
        </dd>
        <dt>Created</dt>
        <dd>{formatOrderDateLong(order.createdAt)}</dd>
        {order.paidAt ? (
          <>
            <dt>Paid</dt>
            <dd>{formatOrderDateLong(order.paidAt)}</dd>
          </>
        ) : null}
        {order.fulfilledAt ? (
          <>
            <dt>Fulfilled</dt>
            <dd>{formatOrderDateLong(order.fulfilledAt)}</dd>
          </>
        ) : null}
        {order.externalRef ? (
          <>
            <dt>External reference</dt>
            <dd className="wrap-anywhere">{order.externalRef}</dd>
          </>
        ) : null}
      </dl>
      {error ? (
        <p
          role="alert"
          className="animate-fade-in rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      {writable ? (
        <div className="sticky -bottom-5 -mx-5 mt-auto -mb-5 flex flex-wrap gap-2 border-t bg-card px-5 py-3">
          {next
            .filter((status) => status !== "CANCELLED")
            .map((status) => (
              <Button
                key={status}
                size="md"
                className="flex-1"
                loading={changing === status}
                disabled={changing !== undefined}
                onClick={() => void move(status)}
              >
                {ACTION_LABEL[status]}
              </Button>
            ))}
          {draft ? (
            <Button variant="outline" size="md" onClick={onEdit}>
              Edit order
            </Button>
          ) : null}
          {next.includes("CANCELLED") ? (
            <Button
              variant={confirmCancel ? "destructive" : "outline"}
              size="md"
              loading={changing === "CANCELLED"}
              disabled={changing !== undefined}
              onClick={() => {
                if (!confirmCancel) setConfirmCancel(true);
                else void move("CANCELLED");
              }}
            >
              {confirmCancel ? "Confirm cancel" : ACTION_LABEL.CANCELLED}
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
