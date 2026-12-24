import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";

import type { ActivityCustomerChoice } from "@/components/molecules/activity-form";
import type { ActivityList } from "@/components/organisms/activities/use-activity-list";
import {
  activityErrorMessage,
  archiveActivity,
  createActivity,
  updateActivity,
  type Activity,
  type ActivityInput,
} from "@/lib/api/activities";
import type { ApiResult } from "@/lib/api/call";
import { listCustomerChoices } from "@/lib/api/contacts";
import type { Workspace } from "@/lib/api/workspaces";

type Mode =
  { kind: "idle" } | { kind: "create" } | { kind: "edit"; activity: Activity };

/** The dialog of the activities page: what it edits, and what saving and archiving do. */
export function useActivityDialog(workspace: Workspace, list: ActivityList) {
  const router = useRouter();
  const { load, setNotice, type, setType } = list;
  const [customers, setCustomers] = useState<ActivityCustomerChoice[]>([]);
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
    void loadCustomers();
  }

  function startEdit(activity: Activity) {
    setMode({ kind: "edit", activity });
    setOpen(true);
    void loadCustomers();
  }

  return {
    customers,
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
