"use client";

import { UserMinus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Select } from "@/components/atoms/select";
import { Skeleton } from "@/components/atoms/skeleton";
import { MemberAddForm } from "@/components/molecules/member-add-form";
import {
  RecordCell,
  RecordHead,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListTotals,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import { currentUser } from "@/lib/api/auth";
import type { ApiResult } from "@/lib/api/call";
import {
  addMember,
  changeMemberRole,
  listMembers,
  memberErrorMessage,
  removeMember,
  roleLabel,
  rolesYouCanAdd,
  type Member,
  type MemberRole,
} from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; members: Member[]; meId: string };

type WorkspaceMembersProps = {
  workspace: Workspace;
  /** Called after any successful change, so the parent can refresh the caller's own role. */
  onChanged: () => void;
};

/**
 * Organism: the members of a workspace. What each row offers comes from the backend's `permissions`;
 * the backend enforces every action, so a control that is shown but refused just reports the error.
 */
export function WorkspaceMembers({
  workspace,
  onChanged,
}: WorkspaceMembersProps) {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [notice, setNotice] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const [removingId, setRemovingId] = useState<string>();
  const [inviting, setInviting] = useState(false);
  const [leaving, setLeaving] = useState<"idle" | "confirm" | "busy">("idle");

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
        setState({ kind: "ready", members: list.data, meId: me.id });
      } else if (!list.ok) {
        setState({ kind: "error", message: memberErrorMessage(list) });
      }
    },
    [workspace.id, router],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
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

  async function leave(meId: string) {
    setLeaving("busy");
    const result = await removeMember(workspace.id, meId);
    if (result.ok) {
      router.push("/workspaces");
      return;
    }
    setLeaving("idle");
    if (result.status === 401) router.replace("/login");
    else setNotice(memberErrorMessage(result));
  }

  if (state.kind === "loading") {
    return (
      <div className="flex flex-col">
        <RecordListHeader title="Members" />
        <div role="status" aria-label="Loading members">
          <Skeleton className="mt-1 h-4 w-20" />
          <div className="-mx-(--gutter) mt-3 flex flex-col divide-y border-t">
            {[0, 1, 2].map((row) => (
              <div
                key={row}
                className="flex h-14 items-center gap-3 px-(--gutter)"
              >
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-56 max-w-full" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (state.kind === "error") {
    return (
      <RecordListError
        title="Members"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  const { members, meId } = state;
  const addable = rolesYouCanAdd(workspace.role);

  return (
    <div className="flex flex-col">
      <RecordListHeader
        title="Members"
        action={
          addable.length > 0 ? (
            <Button onClick={() => setInviting(true)}>
              <UserPlus aria-hidden="true" />
              Add member
            </Button>
          ) : undefined
        }
      />
      <RecordListTotals
        totals={[
          {
            label: members.length === 1 ? "person" : "people",
            value: String(members.length),
          },
        ]}
      />
      <RecordListNotice>{notice}</RecordListNotice>
      <div className="-mx-(--gutter) mt-3 border-y px-(--gutter)">
        <RecordTable
          head={
            <>
              <RecordHead>Member</RecordHead>
              <RecordHead className="w-48">Role</RecordHead>
              <RecordHead className="w-48 text-right">
                <span className="sr-only">Actions</span>
              </RecordHead>
            </>
          }
        >
          {members.map((member) => {
            const self = member.userId === meId;
            const { permissions } = member;
            return (
              <RecordRow
                key={member.userId}
                className="max-md:grid-cols-[minmax(0,1fr)_auto] max-md:items-center"
              >
                <RecordCell className="max-md:col-span-2 md:max-w-0">
                  <div className="flex items-center gap-3">
                    <Avatar name={member.email} />
                    <p className="min-w-0 truncate font-medium">
                      {member.email}
                      {self ? (
                        <span className="font-normal text-muted-foreground">
                          {" "}
                          (you)
                        </span>
                      ) : null}
                    </p>
                  </div>
                </RecordCell>
                <RecordCell className="max-md:pl-11">
                  {permissions.canChangeRole ? (
                    <Select
                      aria-label={`Role for ${member.email}`}
                      className="h-8 w-32 text-sm max-md:h-10"
                      value={member.role}
                      disabled={busyId === member.userId}
                      onChange={(e) =>
                        void changeRole(
                          member.userId,
                          e.target.value as MemberRole,
                        )
                      }
                    >
                      {permissions.assignableRoles.map((role) => (
                        <option key={role} value={role}>
                          {roleLabel(role)}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Badge tone="neutral">{roleLabel(member.role)}</Badge>
                  )}
                </RecordCell>
                <RecordCell className="text-right">
                  {permissions.canRemove && !self ? (
                    removingId === member.userId ? (
                      <span
                        role="group"
                        aria-label={`Confirm removing ${member.email}`}
                        className="inline-flex items-center gap-2"
                      >
                        <Button
                          variant="destructive"
                          loading={busyId === member.userId}
                          onClick={() => void remove(member.userId)}
                        >
                          Remove
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => setRemovingId(undefined)}
                        >
                          Cancel
                        </Button>
                      </span>
                    ) : (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove ${member.email}`}
                        onClick={() => setRemovingId(member.userId)}
                      >
                        <UserMinus />
                      </Button>
                    )
                  ) : null}
                </RecordCell>
              </RecordRow>
            );
          })}
        </RecordTable>
      </div>
      {addable.length > 0 ? (
        <Dialog open={inviting} onOpenChange={setInviting}>
          <DialogContent
            title="Add a member"
            description="The person needs an account already."
          >
            <MemberAddForm
              roles={addable}
              onSubmit={async (email, role) => {
                const result = await addMember(workspace.id, email, role);
                if (result.ok) {
                  setNotice(undefined);
                  setInviting(false);
                  await load(true);
                  onChanged();
                  return undefined;
                }
                if (result.status === 401) router.replace("/login");
                return memberErrorMessage(result);
              }}
            />
          </DialogContent>
        </Dialog>
      ) : null}
      <section className="flex flex-col items-start gap-3 pt-6">
        <div>
          <h3 className="text-sm font-semibold">Leave workspace</h3>
          <p className="text-sm text-muted-foreground">
            You lose access until someone adds you again.
          </p>
        </div>
        {leaving === "idle" ? (
          <Button variant="outline" onClick={() => setLeaving("confirm")}>
            Leave workspace
          </Button>
        ) : (
          <div
            role="group"
            aria-label="Confirm leaving"
            className="flex flex-col gap-3"
          >
            <p className="text-sm">
              Leave {workspace.name}? You lose access until someone adds you
              again.
            </p>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="destructive"
                loading={leaving === "busy"}
                onClick={() => void leave(meId)}
              >
                Yes, leave
              </Button>
              <Button variant="outline" onClick={() => setLeaving("idle")}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
