import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useRef } from "react";

import {
  customerErrorMessage,
  listCustomers,
  type CustomerPage,
  type CustomerStatus,
} from "@/lib/api/customers";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  // `status` is the one `data` belongs to: the tab may be a request ahead of it.
  | { kind: "ready"; data: CustomerPage; status: CustomerStatus };

/** The customers on screen. */
export function useCustomerList(workspace: Workspace) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [status, setStatus] = useState<CustomerStatus>("ACTIVE");
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState<string>();
  const latest = useRef(0);
  const loaded = useRef(false);

  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (!silent) setState({ kind: "loading" });
      const result = await listCustomers(workspace.id, status, page);
      if (request !== latest.current) return;
      if (result.ok) {
        loaded.current = true;
        setState({ kind: "ready", data: result.data, status });
      } else if (result.status === 401) {
        router.replace("/login");
      } else {
        setState({ kind: "error", message: customerErrorMessage(result) });
      }
    },
    [workspace.id, status, page, router],
  );

  // The first load shows skeletons; later ones keep the tabs in place.
  useEffect(() => {
    void load(loaded.current);
  }, [load]);

  return {
    state,
    notice,
    setNotice,
    status,
    setStatus,
    page,
    setPage,
    load,
  };
}

export type CustomerList = ReturnType<typeof useCustomerList>;
