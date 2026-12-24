"use client";

import { Plus, ShoppingBag } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { cn } from "cn";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Input } from "@/components/atoms/input";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import {
  OrderForm,
  type OrderCustomerChoice,
} from "@/components/molecules/order-form";
import {
  FILTER,
  RecordCell,
  RecordHead,
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListPages,
  RecordListSkeleton,
  RecordListToolbar,
  RecordListTotals,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import { OrderDetail } from "@/components/organisms/order-detail";
import { ORDER_STATUS_BADGE } from "@/components/organisms/order-tones";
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
 * Organism: the orders of a workspace with its totals, status tabs, search and a customer filter. A row
 * opens the order in a side panel, where a draft is also edited; a new order uses a dialog. Write
 * controls are a convenience for roles that may write; the backend enforces every action, so a refused
 * one just reports the error.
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

  if (state.kind === "loading") {
    return <RecordListSkeleton title="Orders" label="Loading orders" totals />;
  }

  if (state.kind === "error") {
    return (
      <RecordListError
        title="Orders"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  const { items, total, counts } = state.data;
  const filtered = customerId !== "" || search !== "";
  const dialogOpen =
    open && mode.kind !== "idle" && (mode.kind === "create" || !!current);

  const dialogTitle =
    mode.kind === "create"
      ? "New order"
      : mode.kind === "edit"
        ? "Edit order"
        : current
          ? `Order ${orderNumber(current)}`
          : "Order";

  const createButton = writable ? (
    <Button onClick={() => startCreate()}>
      <Plus aria-hidden="true" />
      New order
    </Button>
  ) : undefined;

  const totals = [
    {
      label: "revenue this month",
      value: summary ? formatMoney(summary.revenueThisMonth) : "-",
    },
    {
      label: "awaiting payment",
      value: summary ? formatMoney(summary.awaitingPayment) : "-",
    },
    {
      label: "fulfilled this month",
      value: summary ? String(summary.fulfilledThisMonth) : "-",
    },
  ];

  return (
    <div className="flex flex-1 flex-col" aria-busy={refreshing}>
      <RecordListHeader title="Orders" action={createButton} />
      <RecordListTotals totals={totals} />
      <RecordListToolbar
        beside="xl"
        tabs={
          <SegmentedControl
            variant="underline"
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
        }
      >
        <Input
          type="search"
          aria-label="Search orders"
          placeholder="Order number"
          className={cn(FILTER, "md:w-52")}
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
        />
        <Select
          aria-label="Filter by customer"
          className={cn(FILTER, "md:w-44")}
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
      </RecordListToolbar>
      <RecordListNotice>{notice}</RecordListNotice>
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
          title={dialogTitle}
          placement={mode.kind === "create" ? "center" : "side"}
          className={
            mode.kind === "create"
              ? "max-w-3xl"
              : mode.kind === "edit"
                ? "max-w-xl"
                : undefined
          }
          description={
            mode.kind === "create"
              ? "Pick the customer and add what they ordered. Totals are worked out for you."
              : mode.kind === "view" && current
                ? (current.customerName ?? "Customer")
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
        <RecordListEmpty
          icon={ShoppingBag}
          title={
            filtered || tab !== "ALL" ? "No matching orders" : "No orders yet"
          }
          hint={
            filtered || tab !== "ALL"
              ? "Try a different search, filter or status."
              : "Create an order when a customer buys something, or after you win a deal."
          }
          action={
            !filtered && tab === "ALL" && writable ? createButton : undefined
          }
        />
      ) : (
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
              selected={dialogOpen && current?.id === order.id}
              className="cursor-pointer max-md:grid-cols-[auto_1fr_auto] max-md:items-baseline"
              // The whole row is a pointer target; the number button inside is the keyboard one.
              onClick={() => view(order)}
            >
              <RecordCell className="max-md:col-start-1 max-md:row-start-2">
                <button
                  type="button"
                  className="rounded text-muted-foreground tabular-nums outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 max-md:text-[13px]"
                >
                  {orderNumber(order)}
                </button>
              </RecordCell>
              <RecordCell className="truncate font-medium max-md:col-span-2 max-md:row-start-1 md:max-w-0 md:min-w-32">
                {order.customerName}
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
      )}
      {items.length > 0 ? (
        <RecordListPages
          label="Order pages"
          page={page}
          pageSize={ORDERS_PAGE_SIZE}
          count={items.length}
          total={total}
          onPage={setPage}
        />
      ) : null}
    </div>
  );
}
