import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import type { OrderList } from "@/components/organisms/orders/use-order-list";
import { useCustomerSearch } from "@/hooks/use-customer-search";
import type { ApiResult } from "@/lib/api/call";
import { getCustomerChoice, type CustomerChoice } from "@/lib/api/contacts";
import {
  archiveOrder,
  canWriteOrders,
  createOrder,
  orderErrorMessage,
  updateOrder,
  type Order,
  type OrderInput,
} from "@/lib/api/orders";
import type { Workspace } from "@/lib/api/workspaces";

type Mode =
  | { kind: "idle" }
  | { kind: "create"; dealId?: string; customer?: CustomerChoice }
  | { kind: "view"; id: string }
  | { kind: "edit"; id: string };

/** The dialog of the orders page: which order it shows, and what saving and archiving do. */
export function useOrderDialog(workspace: Workspace, list: OrderList) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { load, loadSummary, setNotice } = list;
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends.
  const [open, setOpen] = useState(false);
  // The order shown in the dialog, kept while the list behind it refreshes.
  const [current, setCurrent] = useState<Order>();
  const writable = canWriteOrders(workspace.role);
  const searchCustomers = useCustomerSearch(workspace.id);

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

  function reset() {
    setOpen(false);
    setMode({ kind: "idle" });
  }

  function startCreate(deal?: { dealId: string; customer: CustomerChoice }) {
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
      void getCustomerChoice(workspace.id, fromCustomer).then((result) =>
        startCreate({
          dealId: fromDeal,
          customer: result.ok
            ? result.data
            : { id: fromCustomer, name: "Customer", archived: false },
        }),
      );
    }
    router.replace(pathname);
  }, [fromDeal, fromCustomer, writable, workspace.id, pathname, router]);

  function view(order: Order) {
    setCurrent(order);
    setMode({ kind: "view", id: order.id });
    setOpen(true);
  }

  return {
    mode,
    setMode,
    setOpen,
    current,
    setCurrent,
    searchCustomers,
    writable,
    dialogOpen:
      open && mode.kind !== "idle" && (mode.kind === "create" || !!current),
    save,
    archive,
    reset,
    startCreate,
    view,
  };
}

export type OrderDialogState = ReturnType<typeof useOrderDialog>;
