import { useRouter } from "next/navigation";
import { useState } from "react";

import type { ActivityList } from "@/components/organisms/activities/use-activity-list";
import { useCustomerSearch } from "@/hooks/use-customer-search";
import {
  activityErrorMessage,
  archiveActivity,
  createActivity,
  updateActivity,
  type Activity,
  type ActivityInput,
} from "@/lib/api/activities";
import type { ApiResult } from "@/lib/api/call";
import { getCustomerChoice, type CustomerChoice } from "@/lib/api/contacts";
import type { Workspace } from "@/lib/api/workspaces";

type Mode =
  | { kind: "idle" }
  | { kind: "create" }
  | { kind: "edit"; activity: Activity; customer: CustomerChoice | null };

/** The dialog of the activities page: what it edits, and what saving and archiving do. */
export function useActivityDialog(workspace: Workspace, list: ActivityList) {
  const router = useRouter();
  const { load, setNotice, type, setType } = list;
  const searchCustomers = useCustomerSearch(workspace.id);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends.
  const [open, setOpen] = useState(false);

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
    return activityErrorMessage(result);
  }

  async function save(input: ActivityInput) {
    const result =
      mode.kind === "edit"
        ? await updateActivity(workspace.id, mode.activity.id, input)
        : await createActivity(workspace.id, input);
    const failure = await settle(result);
    if (!failure) {
      setOpen(false);
      // A new activity of another type belongs on that tab.
      if (result.ok && input.type && input.type !== type) setType(input.type);
    }
    return failure;
  }

  async function archive() {
    if (mode.kind !== "edit") return undefined;
    const failure = await settle(
      await archiveActivity(workspace.id, mode.activity.id),
    );
    if (!failure) setOpen(false);
    return failure;
  }

  function startCreate() {
    setMode({ kind: "create" });
    setOpen(true);
  }

  async function startEdit(activity: Activity) {
    setMode({
      kind: "edit",
      activity,
      customer: await customerOf(workspace.id, activity),
    });
    setOpen(true);
  }

  return {
    searchCustomers,
    mode,
    setMode,
    setOpen,
    formOpen: open && mode.kind !== "idle",
    save,
    archive,
    startCreate,
    startEdit,
  };
}

export type ActivityDialogState = ReturnType<typeof useActivityDialog>;

/** The customer of an activity. `relatedName` is the contact's name when there is a contact, so that one is looked up. */
async function customerOf(
  workspaceId: string,
  { customerId, contactId, relatedName }: Activity,
): Promise<CustomerChoice | null> {
  if (!customerId) return null;
  if (contactId) {
    const result = await getCustomerChoice(workspaceId, customerId);
    if (result.ok) return result.data;
  }
  return {
    id: customerId,
    name: (!contactId && relatedName) || "Customer",
    archived: false,
  };
}
