import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useRef } from "react";

import { useCustomerSearch } from "@/hooks/use-customer-search";
import {
  contactErrorMessage,
  listContacts,
  getCustomerChoice,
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

/** The customers of the contacts on a page that the first customers do not include. */
async function loadMissing(
  workspaceId: string,
  contacts: ContactPage,
  known: CustomerChoice[],
) {
  const ids = new Set(contacts.items.map((c) => c.customerId));
  for (const { id } of known) ids.delete(id);
  const found = await Promise.all(
    [...ids].map((id) => getCustomerChoice(workspaceId, id)),
  );
  return found.flatMap((result) => (result.ok ? [result.data] : []));
}

/** The contacts on screen, the customers that name them and the one they are filtered by. */
export function useContactList(workspace: Workspace) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [customers, setCustomers] = useState<CustomerChoice[]>([]);
  const [status, setStatus] = useState<ContactStatus>("ACTIVE");
  const [customer, setCustomer] = useState<CustomerChoice | null>(null);
  const customerId = customer?.id ?? "";
  const searchCustomers = useCustomerSearch(workspace.id, true);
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
      const known = choices.ok ? choices.data : [];
      const missing = result.ok
        ? await loadMissing(workspace.id, result.data, known)
        : [];
      if (request !== latest.current) return;
      if (choices.ok) setCustomers([...known, ...missing]);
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
    customer,
    setCustomer,
    searchCustomers,
  };
}

export type ContactList = ReturnType<typeof useContactList>;
