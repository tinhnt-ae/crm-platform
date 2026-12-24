import { PersonName } from "@/components/molecules/person-cell";
import { Badge } from "@/components/atoms/badge";
import { ORDER_STATUS_BADGE } from "@/components/organisms/orders/order-tones";

const SAMPLE = [
  { customer: "Harbor Coffee", total: "$2,076", status: "PAID" },
  { customer: "Maple Bakery", total: "$680", status: "FULFILLED" },
  { customer: "Kestrel Logistics", total: "$5,480", status: "DRAFT" },
  { customer: "Summit Cycling", total: "$826", status: "FULFILLED" },
  { customer: "Lumen Dental", total: "$4,800", status: "CANCELLED" },
] as const;

const LABEL = {
  DRAFT: "Draft",
  PAID: "Paid",
  FULFILLED: "Fulfilled",
  CANCELLED: "Cancelled",
};

/** Organism: a still picture of the order list for the public page. Sample data, decorative only. */
export function HomePreview() {
  return (
    <div
      aria-hidden="true"
      className="animate-fade-up rounded-xl border [animation-delay:80ms] bg-card text-sm select-none"
    >
      <p className="px-5 pt-4 text-base font-semibold tracking-tight">Orders</p>
      <p className="flex gap-5 border-b px-5 pt-2">
        {["All", "Draft", "Paid", "Fulfilled"].map((tab, i) => (
          <span
            key={tab}
            className={
              i === 0
                ? "-mb-px border-b-2 border-primary pb-2 font-medium"
                : "pb-2 text-muted-foreground"
            }
          >
            {tab}
          </span>
        ))}
      </p>
      <div data-entering className="stagger divide-y">
        {SAMPLE.map(({ customer, total, status }) => (
          <div
            key={customer}
            className="grid h-12 animate-fade-up grid-cols-[minmax(0,1fr)_6rem_3.5rem] items-center gap-2 px-5"
          >
            <PersonName name={customer} className="font-medium" />
            <Badge {...ORDER_STATUS_BADGE[status]}>{LABEL[status]}</Badge>
            <span className="text-right font-medium tabular-nums">{total}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
