import { UserMinus } from "lucide-react";

import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Select } from "@/components/atoms/select";
import {
  RecordCell,
  RecordHead,
  RecordRow,
  RecordTable,
} from "@/components/molecules/record-list";
import type { Members } from "@/components/organisms/members/use-members";
import { roleLabel, type Member, type MemberRole } from "@/lib/api/members";

/** Organism: the rows of the members page. Each offers what the backend says the caller may do. */
export function MemberTable({
  items,
  meId,
  members,
}: {
  items: Member[];
  /** The signed-in user. */
  meId: string;
  members: Members;
}) {
  const { busyId, removingId, setRemovingId, changeRole, remove } = members;
  return (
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
      {items.map((member) => {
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
                    void changeRole(member.userId, e.target.value as MemberRole)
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
                    className="inline-flex animate-fade-in items-center gap-2"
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
  );
}
