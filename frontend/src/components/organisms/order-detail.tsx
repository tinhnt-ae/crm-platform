"use client";

import { Pencil } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";
import { ORDER_STATUS_TONE } from "@/components/organisms/order-tones";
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
    <div className="grid gap-6 md:grid-cols-[2fr_1fr]">
      <div className="flex min-w-0 flex-col gap-4">
        {order.notes ? (
          <p className="rounded-lg bg-muted/50 px-3 py-2 text-sm whitespace-pre-wrap">
            {order.notes}
          </p>
        ) : null}
        <div className="overflow-hidden rounded-lg border">
          <Table aria-label="Order items">
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Item</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Unit price</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {order.items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="max-w-0 min-w-32 truncate">
                    {item.productName}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {item.quantity}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(item.unitPrice)}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(item.lineTotal)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <p className="flex items-baseline justify-between border-t bg-muted/40 px-4 py-3 text-sm font-medium">
            <span>Order total</span>
            <span className="text-base tabular-nums">
              {formatMoney(order.total)}
            </span>
          </p>
        </div>
      </div>
      <aside aria-label="Order properties" className="flex flex-col gap-4">
        <dl className="flex flex-col gap-3 text-sm">
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Status
            </dt>
            <dd>
              <Badge tone={ORDER_STATUS_TONE[order.status]}>
                {orderStatusLabel(order.status)}
              </Badge>
            </dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Customer
            </dt>
            <dd>{order.customerName ?? "Customer"}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Created
            </dt>
            <dd>{formatOrderDateLong(order.createdAt)}</dd>
          </div>
          {order.paidAt ? (
            <div className="flex flex-col gap-1">
              <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Paid
              </dt>
              <dd>{formatOrderDateLong(order.paidAt)}</dd>
            </div>
          ) : null}
          {order.fulfilledAt ? (
            <div className="flex flex-col gap-1">
              <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                Fulfilled
              </dt>
              <dd>{formatOrderDateLong(order.fulfilledAt)}</dd>
            </div>
          ) : null}
          {order.externalRef ? (
            <div className="flex flex-col gap-1">
              <dt className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                External reference
              </dt>
              <dd className="wrap-anywhere">{order.externalRef}</dd>
            </div>
          ) : null}
        </dl>
        {error ? (
          <p
            role="alert"
            className="animate-fade-up rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {error}
          </p>
        ) : null}
        {writable ? (
          <div className="flex flex-col items-stretch gap-2">
            {next
              .filter((status) => status !== "CANCELLED")
              .map((status) => (
                <Button
                  key={status}
                  loading={changing === status}
                  disabled={changing !== undefined}
                  onClick={() => void move(status)}
                >
                  {ACTION_LABEL[status]}
                </Button>
              ))}
            {draft ? (
              <Button variant="outline" onClick={onEdit}>
                <Pencil aria-hidden="true" />
                Edit order
              </Button>
            ) : null}
            {next.includes("CANCELLED") ? (
              <Button
                variant="destructive"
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
      </aside>
    </div>
  );
}
