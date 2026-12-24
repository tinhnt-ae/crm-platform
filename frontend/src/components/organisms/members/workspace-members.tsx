"use client";

import { UserPlus } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { MemberAddForm } from "@/components/molecules/member-add-form";
import {
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListTotals,
} from "@/components/molecules/record-list";
import { LeaveWorkspace } from "@/components/organisms/members/leave-workspace";
import { MemberTable } from "@/components/organisms/members/member-table";
import { MembersSkeleton } from "@/components/organisms/members/members-skeleton";
import { useMembers } from "@/components/organisms/members/use-members";
import { rolesYouCanAdd } from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";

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
  const members = useMembers(workspace, onChanged);
  const { state, load } = members;
  const [inviting, setInviting] = useState(false);

  if (state.kind === "loading") return <MembersSkeleton />;

  if (state.kind === "error") {
    return (
      <RecordListError
        title="Members"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  const items = state.members;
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
            label: items.length === 1 ? "person" : "people",
            value: String(items.length),
          },
        ]}
      />
      <RecordListNotice>{members.notice}</RecordListNotice>
      <div className="-mx-(--gutter) mt-3 border-y px-(--gutter)">
        <MemberTable items={items} meId={state.meId} members={members} />
      </div>
      {addable.length > 0 ? (
        <Dialog open={inviting} onOpenChange={setInviting}>
          <DialogContent title="Add a member">
            <MemberAddForm
              roles={addable}
              onSubmit={async (email, role) => {
                const failure = await members.add(email, role);
                if (!failure) setInviting(false);
                return failure;
              }}
            />
          </DialogContent>
        </Dialog>
      ) : null}
      <LeaveWorkspace
        workspace={workspace}
        meId={state.meId}
        onError={members.setNotice}
      />
    </div>
  );
}
