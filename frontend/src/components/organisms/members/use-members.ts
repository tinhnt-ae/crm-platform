import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState, useRef } from "react";

import { currentUser } from "@/lib/api/auth";
import type { ApiResult } from "@/lib/api/call";
import {
  addMember,
  changeMemberRole,
  listMembers,
  memberErrorMessage,
  removeMember,
  type Member,
  type MemberRole,
} from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; members: Member[]; meId: string };

/** The members of a workspace and the changes to them. `onChanged` runs after each that succeeds. */
export function useMembers(workspace: Workspace, onChanged: () => void) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const [removingId, setRemovingId] = useState<string>();
  const loaded = useRef(false);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setState({ kind: "loading" });
      const [list, me] = await Promise.all([
        listMembers(workspace.id),
        currentUser().catch(() => null),
      ]);
      if ((!list.ok && list.status === 401) || (list.ok && !me)) {
        router.replace("/login");
      } else if (list.ok && me) {
        loaded.current = true;
        setState({ kind: "ready", members: list.data, meId: me.id });
      } else if (!list.ok) {
        setState({ kind: "error", message: memberErrorMessage(list) });
      }
    },
    [workspace.id, router],
  );

  useEffect(() => {
    void load(loaded.current);
  }, [load]);

  /** Shows a failure from a mutation, or refreshes everything after a success. */
  async function settle(result: ApiResult<unknown>) {
    if (result.ok) {
      setNotice(undefined);
      await load(true);
      onChanged();
      return;
    }
    if (result.status === 401) {
      router.replace("/login");
      return;
    }
    setNotice(memberErrorMessage(result));
    await load(true);
  }

  async function changeRole(userId: string, role: MemberRole) {
    setBusyId(userId);
    await settle(await changeMemberRole(workspace.id, userId, role));
    setBusyId(undefined);
  }

  async function remove(userId: string) {
    setBusyId(userId);
    setRemovingId(undefined);
    await settle(await removeMember(workspace.id, userId));
    setBusyId(undefined);
  }

  /** Adds a member; resolves to a message when it is refused. */
  async function add(email: string, role: MemberRole) {
    const result = await addMember(workspace.id, email, role);
    if (result.ok) {
      setNotice(undefined);
      await load(true);
      onChanged();
      return undefined;
    }
    if (result.status === 401) router.replace("/login");
    return memberErrorMessage(result);
  }

  return {
    state,
    notice,
    setNotice,
    busyId,
    removingId,
    setRemovingId,
    load,
    add,
    changeRole,
    remove,
  };
}

export type Members = ReturnType<typeof useMembers>;
