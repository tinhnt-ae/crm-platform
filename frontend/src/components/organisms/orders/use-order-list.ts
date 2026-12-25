import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useCustomerSearch } from "@/hooks/use-customer-search";
import { useSearchText } from "@/hooks/use-search-text";
import type { CustomerChoice } from "@/lib/api/contacts";
import {
  getOrderSummary,
  listOrders,
  orderErrorMessage,
  ORDERS_PAGE_SIZE,
  type OrderPage,
  type OrderStatus,
  type OrderSummary,
} from "@/lib/api/orders";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: OrderPage };

export type OrderTab = "ALL" | OrderStatus;

/** The orders on screen, with their filters and totals, and the customer they are filtered by. */
export function useOrderList(workspace: Workspace) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [summary, setSummary] = useState<OrderSummary | null>(null);
  const [tab, setTab] = useState<OrderTab>("ALL");
  const [customer, setCustomer] = useState<CustomerChoice | null>(null);
  const customerId = customer?.id ?? "";
  const searchCustomers = useCustomerSearch(workspace.id, true);
  const [page, setPage] = useState(0);
  const { searchText, setSearchText, search } = useSearchText(setPage);
  const [notice, setNotice] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);

  const loadSummary = useCallback(async () => {
    const result = await getOrderSummary(workspace.id);
    setSummary(result.ok ? result.data : null);
  }, [workspace.id]);

  const loaded = useRef(false);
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
        loaded.current = true;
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
  useEffect(() => {
    void load(loaded.current);
  }, [load]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadSummary();
  }, [loadSummary]);

  return {
    state,
    summary,
    searchCustomers,
    refreshing,
    notice,
    setNotice,
    tab,
    setTab,
    customer,
    setCustomer,
    searchText,
    setSearchText,
    search,
    page,
    setPage,
    load,
    loadSummary,
  };
}

export type OrderList = ReturnType<typeof useOrderList>;
