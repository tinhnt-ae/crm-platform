import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useMemberChoices } from "@/hooks/use-member-choices";
import { useCustomerSearch } from "@/hooks/use-customer-search";
import { useSearchText } from "@/hooks/use-search-text";
import type { CustomerChoice } from "@/lib/api/contacts";
import {
  listTickets,
  TICKETS_PAGE_SIZE,
  ticketErrorMessage,
  type TicketPage,
  type TicketPriority,
  type TicketStatus,
} from "@/lib/api/tickets";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: TicketPage };

export type TicketTab = "ALL" | TicketStatus;

/** The tickets on screen with their filters, and the members to filter by. */
export function useTicketList(workspace: Workspace) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const members = useMemberChoices(workspace.id);
  const [tab, setTab] = useState<TicketTab>("ALL");
  const [priority, setPriority] = useState<TicketPriority | "">("");
  const [assignee, setAssignee] = useState("");
  const [customer, setCustomer] = useState<CustomerChoice | null>(null);
  const customerId = customer?.id ?? "";
  const searchCustomers = useCustomerSearch(workspace.id, true);
  const [page, setPage] = useState(0);
  const { searchText, setSearchText, search } = useSearchText(setPage);
  const [notice, setNotice] = useState<string>();
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(0);
  const loaded = useRef(false);
  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (silent) setRefreshing(true);
      else setState({ kind: "loading" });
      const result = await listTickets(
        workspace.id,
        {
          status: tab === "ALL" ? undefined : tab,
          priority: priority || undefined,
          assignee,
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
          setPage(Math.ceil(total / TICKETS_PAGE_SIZE) - 1);
          return;
        }
        loaded.current = true;
        setState({ kind: "ready", data: result.data });
      } else if (result.status === 401) {
        router.replace("/login");
      } else if (silent) {
        setNotice(ticketErrorMessage(result));
      } else {
        setState({ kind: "error", message: ticketErrorMessage(result) });
      }
    },
    [workspace.id, tab, priority, assignee, customerId, search, page, router],
  );

  // The first load shows skeletons; later ones keep the toolbar (and the search focus) in place.
  useEffect(() => {
    void load(loaded.current);
  }, [load]);

  return {
    state,
    members,
    searchCustomers,
    refreshing,
    notice,
    setNotice,
    tab,
    setTab,
    priority,
    setPriority,
    assignee,
    setAssignee,
    customer,
    setCustomer,
    searchText,
    setSearchText,
    search,
    page,
    setPage,
    load,
  };
}

export type TicketList = ReturnType<typeof useTicketList>;
