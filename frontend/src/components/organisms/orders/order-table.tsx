import { PersonName } from "@/components/molecules/person-cell";
import { Badge } from "@/components/atoms/badge";
import {
  RecordCell,
  RecordHead,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import { ORDER_STATUS_BADGE } from "@/components/organisms/orders/order-tones";
import { formatMoney } from "@/lib/api/deals";
import {
  formatOrderDate,
  orderNumber,
  orderStatusLabel,
  type Order,
} from "@/lib/api/orders";

/** Organism: the rows of the orders page. */
export function OrderTable({
  items,
  openId,
  onOpen,
}: {
  items: Order[];
  /** The order open in the side panel. */
  openId?: string;
  onOpen: (order: Order) => void;
}) {
  return (
    <RecordTable
      head={
        <>
          <RecordHead>Order</RecordHead>
          <RecordHead>Customer</RecordHead>
          <RecordHead>Items</RecordHead>
          <RecordHead>Status</RecordHead>
          <RecordHead className="md:max-lg:hidden">Date</RecordHead>
          <RecordHead className="text-right">Total</RecordHead>
        </>
      }
    >
      {items.map((order) => (
        <RecordRow
          key={order.id}
          selected={order.id === openId}
          className="cursor-pointer max-md:grid-cols-[auto_1fr_auto] max-md:items-baseline"
          // The whole row is a pointer target; the number button inside is the keyboard one.
          onClick={() => onOpen(order)}
        >
          <RecordCell className="max-md:col-start-1 max-md:row-start-2 max-md:pl-8">
            <button
              type="button"
              className="rounded text-muted-foreground tabular-nums outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-md:text-[13px]"
            >
              {orderNumber(order)}
            </button>
          </RecordCell>
          <RecordCell className="font-medium max-md:col-span-2 max-md:row-start-1 md:max-w-0 md:min-w-32">
            <PersonName name={order.customerName ?? "Customer"} />
          </RecordCell>
          <RecordCell className="max-md:col-start-2 max-md:row-start-2 max-md:text-[13px] max-md:text-muted-foreground">
            {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
          </RecordCell>
          <RecordCell className="max-md:col-start-3 max-md:row-start-2 max-md:justify-self-end">
            <Badge {...ORDER_STATUS_BADGE[order.status]}>
              {orderStatusLabel(order.status)}
            </Badge>
          </RecordCell>
          <RecordCell className="text-muted-foreground max-lg:hidden">
            {formatOrderDate(order.createdAt)}
          </RecordCell>
          <RecordCell className="text-right font-medium tabular-nums max-md:col-start-3 max-md:row-start-1">
            {formatMoney(order.total)}
          </RecordCell>
        </RecordRow>
      ))}
    </RecordTable>
  );
}
