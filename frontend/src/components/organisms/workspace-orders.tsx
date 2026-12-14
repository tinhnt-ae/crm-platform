"use client";

import {
  AlertCircle,
  CircleCheck,
  Clock,
  Plus,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent, CardTitle } from "@/components/atoms/card";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Input } from "@/components/atoms/input";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";
import {
  OrderForm,
  type OrderCustomerChoice,
} from "@/components/molecules/order-form";
import { OrderDetail } from "@/components/organisms/order-detail";
import { ORDER_STATUS_TONE } from "@/components/organisms/order-tones";
import type { ApiResult } from "@/lib/api/call";
import { listCustomerChoices, type CustomerChoice } from "@/lib/api/contacts";
import { formatMoney } from "@/lib/api/deals";
import {
  archiveOrder,
  canWriteOrders,
  createOrder,
  formatOrderDate,
  getOrderSummary,
  listOrders,
  orderErrorMessage,
  orderNumber,
  ORDERS_PAGE_SIZE,
  orderStatusLabel,
  updateOrder,
  type Order,
  type OrderInput,
  type OrderPage,
  type OrderStatus,
  type OrderSummary,
} from "@/lib/api/orders";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: OrderPage };

type Mode =
  | { kind: "idle" }
  | { kind: "create"; dealId?: string; customerId?: string }
  | { kind: "view"; id: string }
  | { kind: "edit"; id: string };

type StatusTab = "ALL" | OrderStatus;

/**
 * Organism: the orders of a workspace with a totals strip, status tabs, search and a customer filter.
 * A row opens the order; create and edit use a dialog. Write controls are a convenience for roles that
 * may write; the backend enforces every action, so a refused one just reports the error.
 */
export function WorkspaceOrders({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [summary, setSummary] = useState<OrderSummary | null>(null);
  const [customers, setCustomers] = useState<CustomerChoice[]>([]);
  const [tab, setTab] = useState<StatusTab>("ALL");
  const [customerId, setCustomerId] = useState("");
  const [searchText, setSearchText] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends.
  const [open, setOpen] = useState(false);
  // The order shown in the dialog, kept while the list behind it refreshes.
  const [current, setCurrent] = useState<Order>();
  const [notice, setNotice] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);
  const writable = canWriteOrders(workspace.role);

  const loadSummary = useCallback(async () => {
    const result = await getOrderSummary(workspace.id);
    setSummary(result.ok ? result.data : null);
  }, [workspace.id]);

  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (silent) setRefreshing(true);
      else setState({ kind: "loading" });
      const result = await listOrders(
        workspace.id,
        {
          status: tab === "ALL" ? undefined : tab,
          customerId,
          search,
        },
        page,
      );
      if (request !== latest.current) return;
      setRefreshing(false);
      if (result.ok) {
        const { items, total } = result.data;
        if (items.length === 0 && total > 0 && page > 0) {
          // The last page emptied: step back to the new last page.
          setPage(Math.ceil(total / ORDERS_PAGE_SIZE) - 1);
          return;
        }
        setState({ kind: "ready", data: result.data });
      } else if (result.status === 401) {
        router.replace("/login");
      } else if (silent) {
        setNotice(orderErrorMessage(result));
      } else {
        setState({ kind: "error", message: orderErrorMessage(result) });
      }
    },
    [workspace.id, tab, customerId, search, page, router],
  );

  // The first load shows skeletons; later ones keep the toolbar (and the search focus) in place.
  const loaded = useRef(false);
  useEffect(() => {
    void load(loaded.current);
    loaded.current = true;
  }, [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSummary();
  }, [loadSummary]);

  useEffect(() => {
    let cancelled = false;
    void listCustomerChoices(workspace.id).then((result) => {
      if (!cancelled && result.ok) setCustomers(result.data);
    });
    return () => {
      cancelled = true;
    };
  }, [workspace.id]);

  // Typing in the search box applies after a short pause.
  useEffect(() => {
    const timer = setTimeout(() => {
      const next = searchText.trim();
      if (next === search) return;
      setSearch(next);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchText, search]);

  /** Customers offered in the form; the order's own customer stays selectable even if it was archived. */
  const customerChoices = useMemo<OrderCustomerChoice[]>(() => {
    const active = customers
      .filter((c) => !c.archived)
      .map((c) => ({ id: c.id, name: c.name }));
    if (!current || active.some((c) => c.id === current.customerId))
      return active;
    return [
      { id: current.customerId, name: current.customerName ?? "Customer" },
      ...active,
    ];
  }, [customers, current]);

  /** Returns a message for a failure, or refreshes the list and the totals after a success. */
  async function settle<T>(result: ApiResult<T>) {
    if (result.ok) {
      setNotice(undefined);
      void loadSummary();
      await load(true);
      return undefined;
    }
    if (result.status === 401) {
      router.replace("/login");
      return undefined;
    }
    return orderErrorMessage(result);
  }

  async function save(input: OrderInput) {
    const editing = mode.kind === "edit" ? mode.id : undefined;
    const result = editing
      ? await updateOrder(workspace.id, editing, input)
      : await createOrder(workspace.id, input);
    const failure = await settle(result);
    if (!failure && result.ok) {
      if (editing) {
        // Back to the order, with the saved values.
        setCurrent(result.data);
        setMode({ kind: "view", id: editing });
      } else setOpen(false);
    }
    return failure;
  }

  async function archive() {
    if (mode.kind !== "edit") return undefined;
    const failure = await settle(await archiveOrder(workspace.id, mode.id));
    if (!failure) setOpen(false);
    return failure;
  }

  function narrow(change: () => void) {
    change();
    setPage(0);
    setOpen(false);
    setMode({ kind: "idle" });
    setNotice(undefined);
  }

  function startCreate(deal?: { dealId: string; customerId: string }) {
    setCurrent(undefined);
    setMode({ kind: "create", ...deal });
    setOpen(true);
  }

  // A won deal links here with its id and customer: open the form for it once, then clean the address.
  const dealLink = useRef(false);
  const fromDeal = params.get("dealId");
  const fromCustomer = params.get("customerId");
  useEffect(() => {
    if (dealLink.current || !fromDeal || !fromCustomer) return;
    dealLink.current = true;
    if (writable) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      startCreate({ dealId: fromDeal, customerId: fromCustomer });
    }
    router.replace(pathname);
  }, [fromDeal, fromCustomer, writable, pathname, router]);

  function view(order: Order) {
    setCurrent(order);
    setMode({ kind: "view", id: order.id });
    setOpen(true);
  }

  const heading = (subtitle?: string) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <CardTitle className="text-base">
        <h3>All orders</h3>
      </CardTitle>
      {subtitle ? (
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      ) : null}
    </div>
  );

  if (state.kind === "loading") {
    return (
      <Card className="w-full gap-0 py-0">
        <div className="flex items-center gap-3 border-b p-4">{heading()}</div>
        <div
          role="status"
          aria-label="Loading orders"
          className="flex flex-col divide-y"
        >
          {[0, 1, 2, 3].map((row) => (
            <div key={row} className="flex items-center gap-4 px-4 py-4">
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-40 max-w-full" />
              <Skeleton className="ml-auto hidden h-4 w-24 md:block" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (state.kind === "error") {
    return (
      <Card animate className="w-full gap-0 py-0">
        <div className="flex items-center gap-3 border-b p-4">{heading()}</div>
        <CardContent className="flex flex-col items-start gap-4 p-4">
          <p role="alert" className="flex items-center gap-2 text-sm">
            <AlertCircle
              className="size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            {state.message}
          </p>
          <Button variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { items, total, counts } = state.data;
  const lastPage = Math.max(0, Math.ceil(total / ORDERS_PAGE_SIZE) - 1);
  const filtered = customerId !== "" || search !== "";
  const dialogOpen =
    open && mode.kind !== "idle" && (mode.kind === "create" || !!current);

  const title =
    mode.kind === "create"
      ? "New order"
      : mode.kind === "edit"
        ? "Edit order"
        : current
          ? `Order ${orderNumber(current)}`
          : "Order";

  const kpis = [
    {
      label: "Revenue this month",
      icon: TrendingUp,
      value: summary ? formatMoney(summary.revenueThisMonth) : "-",
    },
    {
      label: "Awaiting payment",
      icon: Clock,
      value: summary ? formatMoney(summary.awaitingPayment) : "-",
    },
    {
      label: "Fulfilled this month",
      icon: CircleCheck,
      value: summary ? String(summary.fulfilledThisMonth) : "-",
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <dl className="grid gap-3 sm:grid-cols-3">
        {kpis.map(({ label, icon: Icon, value }) => (
          <Card key={label} animate className="gap-1 px-4 py-4">
            <dt className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon className="size-4" aria-hidden="true" />
              {label}
            </dt>
            <dd className="text-2xl font-semibold tracking-tight tabular-nums">
              {value}
            </dd>
          </Card>
        ))}
      </dl>
      <Card animate className="w-full gap-0 py-0" aria-busy={refreshing}>
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          {heading(
            `${counts.all} ${counts.all === 1 ? "order" : "orders"} in ${workspace.name}`,
          )}
          <div className="ml-auto flex flex-wrap items-center gap-3">
            {writable ? (
              <Button onClick={() => startCreate()}>
                <Plus aria-hidden="true" />
                New order
              </Button>
            ) : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <SegmentedControl
            label="Order status"
            value={tab}
            options={[
              { value: "ALL", label: "All", count: counts.all },
              { value: "DRAFT", label: "Draft", count: counts.draft },
              { value: "PAID", label: "Paid", count: counts.paid },
              {
                value: "FULFILLED",
                label: "Fulfilled",
                count: counts.fulfilled,
              },
              {
                value: "CANCELLED",
                label: "Cancelled",
                count: counts.cancelled,
              },
            ]}
            onChange={(next) => narrow(() => setTab(next))}
          />
          <div className="ml-auto flex flex-wrap items-center gap-3">
            <Input
              type="search"
              aria-label="Search orders"
              placeholder="Search by order number"
              className="h-8 w-52 text-sm"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
            <Select
              aria-label="Filter by customer"
              className="h-8 w-44 text-sm"
              value={customerId}
              onChange={(e) => narrow(() => setCustomerId(e.target.value))}
            >
              <option value="">All customers</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
        {notice ? (
          <p
            role="alert"
            className="animate-fade-up m-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {notice}
          </p>
        ) : null}
        <Dialog
          open={dialogOpen}
          onOpenChange={setOpen}
          onOpenChangeComplete={(isOpen) => {
            if (!isOpen) {
              setMode({ kind: "idle" });
              setCurrent(undefined);
            }
          }}
        >
          <DialogContent
            title={title}
            className={mode.kind === "idle" ? undefined : "max-w-3xl"}
            description={
              mode.kind === "create"
                ? "Pick the customer and add what they ordered. Totals are worked out for you."
                : mode.kind === "view" && current
                  ? `${current.customerName ?? "Customer"} · ${current.itemCount} ${current.itemCount === 1 ? "item" : "items"}`
                  : undefined
            }
          >
            {mode.kind === "create" ? (
              <OrderForm
                label="New order"
                submitLabel="Create order"
                customers={customerChoices}
                dealId={mode.dealId}
                initial={
                  mode.customerId
                    ? { customerId: mode.customerId, items: [] }
                    : undefined
                }
                onSubmit={save}
                onCancel={() => setOpen(false)}
              />
            ) : null}
            {mode.kind === "edit" && current ? (
              <OrderForm
                key={current.id}
                label="Edit order"
                customerLocked={current.dealId != null}
                submitLabel="Save order"
                customers={customerChoices}
                initial={{
                  customerId: current.customerId,
                  notes: current.notes,
                  items: current.items,
                }}
                onSubmit={save}
                onArchive={archive}
                onCancel={() => setMode({ kind: "view", id: current.id })}
              />
            ) : null}
            {mode.kind === "view" && current ? (
              <OrderDetail
                key={current.id}
                workspaceId={workspace.id}
                order={current}
                writable={writable}
                onChanged={(updated) => {
                  setCurrent(updated);
                  void loadSummary();
                  void load(true);
                }}
                onEdit={() => setMode({ kind: "edit", id: current.id })}
                onUnauthorized={() => router.replace("/login")}
              />
            ) : null}
          </DialogContent>
        </Dialog>
        {items.length === 0 ? (
          <div
            role="status"
            className="flex flex-col items-center gap-3 px-4 py-14 text-center"
          >
            <span
              aria-hidden="true"
              className="grid size-11 place-items-center rounded-full bg-accent text-accent-foreground"
            >
              <ShoppingBag className="size-5" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="text-base font-medium">
                {filtered || tab !== "ALL"
                  ? "No matching orders"
                  : "No orders yet"}
              </p>
              <p className="max-w-xs text-sm text-muted-foreground">
                {filtered || tab !== "ALL"
                  ? "Try a different search, filter or status."
                  : "Create an order when a customer buys something, or after you win a deal."}
              </p>
            </div>
            {!filtered && tab === "ALL" && writable ? (
              <Button onClick={() => startCreate()}>
                <Plus aria-hidden="true" />
                New order
              </Button>
            ) : null}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead className="hidden md:table-cell">Items</TableHead>
                <TableHead className="text-right">Total</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="hidden lg:table-cell">Date</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((order) => (
                <TableRow key={order.id}>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => view(order)}
                      className="rounded font-mono text-muted-foreground outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      {orderNumber(order)}
                    </button>
                  </TableCell>
                  <TableCell className="max-w-0 min-w-32 truncate font-medium">
                    {order.customerName}
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    {formatMoney(order.total)}
                  </TableCell>
                  <TableCell>
                    <Badge tone={ORDER_STATUS_TONE[order.status]}>
                      {orderStatusLabel(order.status)}
                    </Badge>
                  </TableCell>
                  <TableCell className="hidden text-muted-foreground lg:table-cell">
                    {formatOrderDate(order.createdAt)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        {items.length > 0 ? (
          <nav
            aria-label="Order pages"
            className="flex items-center justify-between gap-3 border-t px-4 py-3"
          >
            <span className="text-sm text-muted-foreground">
              Showing {page * ORDERS_PAGE_SIZE + 1}-
              {page * ORDERS_PAGE_SIZE + items.length} of {total}
            </span>
            <span className="flex gap-2">
              <Button
                variant="outline"
                disabled={page === 0}
                onClick={() => setPage(page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="outline"
                disabled={page >= lastPage}
                onClick={() => setPage(page + 1)}
              >
                Next
              </Button>
            </span>
          </nav>
        ) : null}
      </Card>
    </div>
  );
}
