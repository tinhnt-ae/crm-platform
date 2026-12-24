"use client";

import { cn } from "cn";
import { Plus, ShoppingBag } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { Input } from "@/components/atoms/input";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import {
  FILTER,
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListPages,
  RecordListSkeleton,
  RecordListToolbar,
  RecordListTotals,
} from "@/components/molecules/record-list";
import { OrderDialog } from "@/components/organisms/orders/order-dialog";
import { OrderTable } from "@/components/organisms/orders/order-table";
import { useOrderDialog } from "@/components/organisms/orders/use-order-dialog";
import { useOrderList } from "@/components/organisms/orders/use-order-list";
import { formatMoney } from "@/lib/api/deals";
import { ORDERS_PAGE_SIZE } from "@/lib/api/orders";
import type { Workspace } from "@/lib/api/workspaces";

/**
 * Organism: the orders of a workspace with its totals, status tabs, search and a customer filter. A row
 * opens the order in a side panel, where a draft is also edited; a new order uses a dialog. Write
 * controls are a convenience for roles that may write; the backend enforces every action, so a refused
 * one just reports the error.
 */
export function WorkspaceOrders({ workspace }: { workspace: Workspace }) {
  const list = useOrderList(workspace);
  const dialog = useOrderDialog(workspace, list);
  const {
    state,
    summary,
    customers,
    refreshing,
    notice,
    tab,
    setTab,
    customerId,
    setCustomerId,
    searchText,
    setSearchText,
    search,
    page,
    setPage,
    load,
  } = list;
  const { writable } = dialog;

  function narrow(change: () => void) {
    change();
    list.setPage(0);
    dialog.reset();
    list.setNotice(undefined);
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
  const createButton = writable ? (
    <Button onClick={() => dialog.startCreate()}>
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
      <OrderDialog workspace={workspace} list={list} dialog={dialog} />
      {items.length === 0 ? (
        <RecordListEmpty
          icon={ShoppingBag}
          title={
            filtered || tab !== "ALL" ? "No matching orders" : "No orders yet"
          }
          hint={
            filtered || tab !== "ALL"
              ? "Try a different filter."
              : "Create one when a customer buys."
          }
          action={
            !filtered && tab === "ALL" && writable ? createButton : undefined
          }
        />
      ) : (
        <OrderTable
          items={items}
          openId={dialog.dialogOpen ? dialog.current?.id : undefined}
          onOpen={dialog.view}
        />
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
