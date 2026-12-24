import { useRouter } from "next/navigation";
import { useCallback, useMemo, useState } from "react";

import type {
  DealContactChoice,
  DealCustomerChoice,
  DealFormValues,
} from "@/components/molecules/deal-form";
import type { DealBoardState } from "@/components/organisms/deals/use-deal-board";
import type { ApiResult } from "@/lib/api/call";
import { listContacts, listCustomerChoices } from "@/lib/api/contacts";
import {
  archiveDeal,
  changeDealStage,
  createDeal,
  dealErrorMessage,
  updateDeal,
  type Deal,
  type DealStage,
} from "@/lib/api/deals";
import type { Workspace } from "@/lib/api/workspaces";

type Mode =
  | { kind: "idle" }
  | { kind: "create"; stage: DealStage }
  | { kind: "edit"; deal: Deal };

/** The dialog of the pipeline: which deal it edits, and what saving and archiving do. */
export function useDealDialog(workspace: Workspace, board: DealBoardState) {
  const router = useRouter();
  const { load, setNotice } = board;
  const [customers, setCustomers] = useState<DealCustomerChoice[]>([]);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends.
  const [open, setOpen] = useState(false);

  const loadCustomers = useCallback(async () => {
    const result = await listCustomerChoices(workspace.id);
    if (result.ok) {
      setCustomers(
        result.data
          .filter((c) => !c.archived)
          .map((c) => ({ id: c.id, name: c.name })),
      );
    }
  }, [workspace.id]);

  const loadContacts = useCallback(
    async (customerId: string): Promise<DealContactChoice[] | null> => {
      const result = await listContacts(workspace.id, "ACTIVE", customerId, 0);
      return result.ok
        ? result.data.items.map((c) => ({ id: c.id, name: c.name }))
        : null;
    },
    [workspace.id],
  );

  /** Customers offered in the form; the deal's own customer stays selectable even if it was archived. */
  const customerChoices = useMemo(() => {
    if (mode.kind !== "edit") return customers;
    const own = mode.deal;
    return customers.some((c) => c.id === own.customerId)
      ? customers
      : [
          { id: own.customerId, name: own.customerName ?? "Customer" },
          ...customers,
        ];
  }, [customers, mode]);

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
    return dealErrorMessage(result);
  }

  async function save(values: DealFormValues) {
    if (mode.kind === "edit") {
      const result = await updateDeal(workspace.id, mode.deal.id, values.input);
      if (!result.ok) return settle(result);
      if (values.stage !== mode.deal.stage) {
        const moved = await changeDealStage(
          workspace.id,
          mode.deal.id,
          values.stage,
        );
        if (!moved.ok) {
          await load(true);
          return dealErrorMessage(moved);
        }
      }
      const failure = await settle(result);
      if (!failure) setOpen(false);
      return failure;
    }
    const result = await createDeal(workspace.id, values.input);
    if (!result.ok) return settle(result);
    if (values.stage !== "PROSPECTING") {
      // A new deal always starts in Prospecting; "Add deal" in another column moves it there.
      const moved = await changeDealStage(
        workspace.id,
        result.data.id,
        values.stage,
      );
      if (!moved.ok) setNotice(dealErrorMessage(moved));
    }
    const failure = await settle(result);
    if (!failure) setOpen(false);
    return failure;
  }

  async function archive() {
    if (mode.kind !== "edit") return undefined;
    const failure = await settle(await archiveDeal(workspace.id, mode.deal.id));
    if (!failure) setOpen(false);
    return failure;
  }

  function startCreate(stage: DealStage = "PROSPECTING") {
    setMode({ kind: "create", stage });
    setOpen(true);
    void loadCustomers();
  }

  function startEdit(deal: Deal) {
    setMode({ kind: "edit", deal });
    setOpen(true);
    void loadCustomers();
  }

  return {
    mode,
    setMode,
    setOpen,
    formOpen: open && mode.kind !== "idle",
    customerChoices,
    loadContacts,
    save,
    archive,
    startCreate,
    startEdit,
  };
}

export type DealDialogState = ReturnType<typeof useDealDialog>;
