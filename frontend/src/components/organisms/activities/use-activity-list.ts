import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useMemberChoices } from "@/hooks/use-member-choices";
import {
  activityErrorMessage,
  COMPLETED_PAGE_SIZE,
  isCompletable,
  listActivities,
  OPEN_PAGE_SIZE,
  setActivityCompleted,
  type Activity,
  type ActivityPage,
  type ActivityType,
} from "@/lib/api/activities";
import type { Workspace } from "@/lib/api/workspaces";

type Data = { open: ActivityPage; completed: ActivityPage | null };

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: Data };

/** The activities on screen: open and lately completed ones of one type, and who to filter by. */
export function useActivityList(workspace: Workspace) {
  const router = useRouter();
  const [type, setType] = useState<ActivityType>("TASK");
  const [assignee, setAssignee] = useState("");
  const [state, setState] = useState<State>({ kind: "loading" });
  const assignees = useMemberChoices(workspace.id);
  const [notice, setNotice] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const latest = useRef(0);

  const loaded = useRef(false);
  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (!silent) setState({ kind: "loading" });
      const query = { type, assignee };
      const [opened, completed] = await Promise.all([
        listActivities(workspace.id, {
          ...query,
          status: "OPEN",
          size: OPEN_PAGE_SIZE,
        }),
        isCompletable(type)
          ? listActivities(workspace.id, {
              ...query,
              status: "COMPLETED",
              size: COMPLETED_PAGE_SIZE,
            })
          : Promise.resolve(null),
      ]);
      if (request !== latest.current) return;
      const failed = !opened.ok
        ? opened
        : completed && !completed.ok
          ? completed
          : null;
      if (failed) {
        if (failed.status === 401) router.replace("/login");
        else if (silent) setNotice(activityErrorMessage(failed));
        else setState({ kind: "error", message: activityErrorMessage(failed) });
        return;
      }
      if (!opened.ok) return;
      loaded.current = true;
      setState({
        kind: "ready",
        data: {
          open: opened.data,
          completed: completed?.ok ? completed.data : null,
        },
      });
    },
    [workspace.id, type, assignee, router],
  );

  useEffect(() => {
    void load(loaded.current);
  }, [load]);

  async function toggle(activity: Activity) {
    setNotice(undefined);
    setBusyId(activity.id);
    const result = await setActivityCompleted(
      workspace.id,
      activity.id,
      !activity.completed,
    );
    if (!result.ok) {
      if (result.status === 401) router.replace("/login");
      else setNotice(activityErrorMessage(result));
    }
    await load(true);
    setBusyId(undefined);
  }

  return {
    state,
    assignees,
    type,
    setType,
    assignee,
    setAssignee,
    notice,
    setNotice,
    busyId,
    load,
    toggle,
  };
}

export type ActivityList = ReturnType<typeof useActivityList>;
