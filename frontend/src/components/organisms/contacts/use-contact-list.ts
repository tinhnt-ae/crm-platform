import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useRef } from "react";

import {
  contactErrorMessage,
  listContacts,
  listCustomerChoices,
  type ContactPage,
  type ContactStatus,
  type CustomerChoice,
} from "@/lib/api/contacts";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  // `status` is the one `data` belongs to: the tab may be a request ahead of it.
  | { kind: "ready"; data: ContactPage; status: ContactStatus };

/** The contacts on screen and the customers to filter by. */
export function useContactList(workspace: Workspace) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [customers, setCustomers] = useState<CustomerChoice[]>([]);
  const [status, setStatus] = useState<ContactStatus>("ACTIVE");
  const [customerId, setCustomerId] = useState("");
  const [page, setPage] = useState(0);
  const [notice, setNotice] = useState<string>();
  const latest = useRef(0);
  const loaded = useRef(false);

  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (!silent) setState({ kind: "loading" });
      const [result, choices] = await Promise.all([
        listContacts(workspace.id, status, customerId || undefined, page),
        listCustomerChoices(workspace.id),
      ]);
      if (request !== latest.current) return;
      if (choices.ok) setCustomers(choices.data);
      if (result.ok) {
        loaded.current = true;
        setState({ kind: "ready", data: result.data, status });
      } else if (result.status === 401) {
        router.replace("/login");
      } else {
        setState({ kind: "error", message: contactErrorMessage(result) });
      }
    },
    [workspace.id, status, customerId, page, router],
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
    customers,
    customerId,
    setCustomerId,
  };
}

export type ContactList = ReturnType<typeof useContactList>;
