import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useMemberChoices } from "@/hooks/use-member-choices";
import { useSearchText } from "@/hooks/use-search-text";
import {
  LEADS_PAGE_SIZE,
  leadErrorMessage,
  listLeads,
  type LeadPage,
  type LeadSource,
  type LeadStatus,
} from "@/lib/api/leads";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: LeadPage };

export type LeadTab = "ALL" | LeadStatus;

/** The leads on screen with their filters, and the members to filter by. */
export function useLeadList(workspace: Workspace) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const owners = useMemberChoices(workspace.id);
  const [tab, setTab] = useState<LeadTab>("ALL");
  const [source, setSource] = useState<LeadSource | "">("");
  const [owner, setOwner] = useState("");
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
      const result = await listLeads(
        workspace.id,
        {
          status: tab === "ALL" ? undefined : tab,
          source: source || undefined,
          owner,
          search,
        },
        page,
      );
      if (request !== latest.current) return;
      setRefreshing(false);
      if (result.ok) {
        const { items, total } = result.data;
        if (items.length === 0 && total > 0 && page > 0) {
          // The last page emptied (its leads were archived): step back to the new last page.
          setPage(Math.ceil(total / LEADS_PAGE_SIZE) - 1);
          return;
        }
        loaded.current = true;
        setState({ kind: "ready", data: result.data });
      } else if (result.status === 401) {
        router.replace("/login");
      } else if (silent) {
        setNotice(leadErrorMessage(result));
      } else {
        setState({ kind: "error", message: leadErrorMessage(result) });
      }
    },
    [workspace.id, tab, source, owner, search, page, router],
  );

  // The first load shows skeletons; later ones keep the toolbar (and the search focus) in place.
  useEffect(() => {
    void load(loaded.current);
  }, [load]);

  return {
    state,
    owners,
    refreshing,
    notice,
    setNotice,
    tab,
    setTab,
    source,
    setSource,
    owner,
    setOwner,
    searchText,
    setSearchText,
    search,
    page,
    setPage,
    load,
  };
}

export type LeadList = ReturnType<typeof useLeadList>;
