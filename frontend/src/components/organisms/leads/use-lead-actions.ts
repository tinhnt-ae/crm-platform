import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import type { LeadList } from "@/components/organisms/leads/use-lead-list";
import type { ApiResult } from "@/lib/api/call";
import { listCustomerChoices, type CustomerChoice } from "@/lib/api/contacts";
import {
  archiveLead,
  canWriteLeads,
  convertLead,
  createLead,
  leadErrorMessage,
  updateLead,
  type LeadInput,
} from "@/lib/api/leads";
import type { Workspace } from "@/lib/api/workspaces";

type Mode =
  | { kind: "idle" }
  | { kind: "create" }
  | { kind: "edit"; id: string }
  | { kind: "convert"; id: string };

/** What can be done to a lead: add, edit, convert and archive, with the dialog the forms are in. */
export function useLeadActions(workspace: Workspace, list: LeadList) {
  const router = useRouter();
  const { load, setNotice } = list;
  // Active customers a lead can be converted into; null until loaded or when they could not be read.
  const [customers, setCustomers] = useState<CustomerChoice[] | null>(null);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends so the form stays visible.
  const [open, setOpen] = useState(false);
  const [archivingId, setArchivingId] = useState<string>();
  const [busyId, setBusyId] = useState<string>();

  const loadCustomers = useCallback(async () => {
    const result = await listCustomerChoices(workspace.id);
    setCustomers(result.ok ? result.data.filter((c) => !c.archived) : null);
  }, [workspace.id]);

  /** Returns a message for a failure, or refreshes the list after a success. */
  async function settle(result: ApiResult<unknown>) {
    if (result.ok) {
      setNotice(undefined);
      await load(true);
      return undefined;
    }
    if (result.status === 401) {
      router.replace("/login");
      return undefined;
    }
    return leadErrorMessage(result);
  }

  async function save(values: LeadInput) {
    const result =
      mode.kind === "edit"
        ? await updateLead(workspace.id, mode.id, values)
        : await createLead(workspace.id, values);
    const failure = await settle(result);
    if (!failure && result.ok) setOpen(false);
    return failure;
  }

  async function convert(customerId: string | undefined) {
    if (mode.kind !== "convert") return undefined;
    const result = await convertLead(workspace.id, mode.id, customerId);
    const failure = await settle(result);
    if (!failure && result.ok) setOpen(false);
    return failure;
  }

  function startConvert(id: string) {
    setMode({ kind: "convert", id });
    setOpen(true);
    void loadCustomers();
  }

  async function archive(id: string) {
    setBusyId(id);
    setArchivingId(undefined);
    const failure = await settle(await archiveLead(workspace.id, id));
    if (failure) {
      setNotice(failure);
      await load(true);
    }
    setBusyId(undefined);
  }

  function reset() {
    setOpen(false);
    setMode({ kind: "idle" });
    setArchivingId(undefined);
  }

  function startEdit(id: string) {
    setMode({ kind: "edit", id });
    setOpen(true);
  }

  function startCreate() {
    setMode({ kind: "create" });
    setOpen(true);
  }

  return {
    writable: canWriteLeads(workspace.role),
    customers,
    mode,
    setMode,
    open,
    setOpen,
    archivingId,
    setArchivingId,
    busyId,
    save,
    convert,
    archive,
    reset,
    startCreate,
    startEdit,
    startConvert,
  };
}

export type LeadActions = ReturnType<typeof useLeadActions>;
