"use client";

import { AlertCircle, UserMinus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent, CardTitle } from "@/components/atoms/card";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Select } from "@/components/atoms/select";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";
import { MemberAddForm } from "@/components/molecules/member-add-form";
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

  const heading = (subtitle?: string) => (
    <div className="flex min-w-0 flex-col gap-0.5">
      <CardTitle className="text-base">
        <h3>Members</h3>
      </CardTitle>
      {subtitle ? (
        <p className="text-sm text-muted-foreground">{subtitle}</p>
      ) : null}
    </div>
  );

  if (state.kind === "loading") {
    return (
      <Card className="w-full gap-0 py-0">
        <div className="flex items-center gap-3 border-b p-4">{heading()}</div>
        <div
          role="status"
          aria-label="Loading members"
          className="flex flex-col divide-y"
        >
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-3 px-4 py-4">
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-4 w-56 max-w-full" />
            </div>
          ))}
        </div>
      </Card>
    );
  }

  if (state.kind === "error") {
    return (
      <Card animate className="w-full gap-0 py-0">
        <div className="flex items-center gap-3 border-b p-4">{heading()}</div>
        <CardContent className="flex flex-col items-start gap-4 p-4">
          <p role="alert" className="flex items-center gap-2 text-sm">
            <AlertCircle
              className="size-4 shrink-0 text-destructive"
              aria-hidden="true"
            />
            {state.message}
          </p>
          <Button variant="outline" onClick={() => void load()}>
            Retry
          </Button>
        </CardContent>
      </Card>
    );
  }

  const { members, meId } = state;
  const addable = rolesYouCanAdd(workspace.role);

  return (
    <div className="flex flex-col gap-6">
      <Card animate className="w-full gap-0 py-0">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          {heading(
            `${members.length} ${members.length === 1 ? "person" : "people"} in ${workspace.name}`,
          )}
          {addable.length > 0 ? (
            <Button className="ml-auto" onClick={() => setInviting(true)}>
              <UserPlus aria-hidden="true" />
              Add member
            </Button>
          ) : null}
        </div>
        {notice ? (
          <p
            role="alert"
            className="animate-fade-up m-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
          >
            {notice}
          </p>
        ) : null}
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Member</TableHead>
              <TableHead className="w-36">Role</TableHead>
              <TableHead className="w-24 text-right">
                <span className="sr-only">Actions</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((member) => {
              const self = member.userId === meId;
              const { permissions } = member;
              return (
                <TableRow key={member.userId}>
                  <TableCell className="max-w-0 min-w-36">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="grid size-8 shrink-0 place-items-center rounded-full bg-accent text-sm font-semibold text-accent-foreground uppercase"
                      >
                        {member.email.charAt(0)}
                      </span>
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
                  </TableCell>
                  <TableCell>
                    {permissions.canChangeRole ? (
                      <Select
                        aria-label={`Role for ${member.email}`}
                        className="h-8 w-32 text-sm"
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
                  </TableCell>
                  <TableCell className="text-right">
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
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </Card>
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
      <div className="flex flex-col items-start gap-3 rounded-2xl border border-destructive/25 p-4">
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
      </div>
    </div>
  );
}
