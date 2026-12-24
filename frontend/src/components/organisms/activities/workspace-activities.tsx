"use client";

import { cn } from "cn";
import { ListChecks, Plus } from "lucide-react";

import { Button } from "@/components/atoms/button";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Select } from "@/components/atoms/select";
import {
  FILTER,
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListSkeleton,
  RecordListToolbar,
} from "@/components/molecules/record-list";
import { ActivityDialog } from "@/components/organisms/activities/activity-dialog";
import { ActivityGroups } from "@/components/organisms/activities/activity-groups";
import { ActivityRow } from "@/components/organisms/activities/activity-row";
import { useActivityDialog } from "@/components/organisms/activities/use-activity-dialog";
import { useActivityList } from "@/components/organisms/activities/use-activity-list";
import {
  ACTIVITY_TYPES,
  activityTypePlural,
  canWriteActivities,
  UNASSIGNED,
  type Activity,
  type ActivityType,
} from "@/lib/api/activities";
import type { Workspace } from "@/lib/api/workspaces";

/**
 * Organism: the activities of a workspace, one tab per type. Open ones are grouped Overdue, Today,
 * Upcoming and No due date; the latest completed ones follow. Create and edit happen in a dialog.
 * Write controls are a convenience for roles that may write; the backend enforces every action, so
 * a refused one just reports the error and the list is read again.
 */
export function WorkspaceActivities({ workspace }: { workspace: Workspace }) {
  const list = useActivityList(workspace);
  const dialog = useActivityDialog(workspace, list);
  const {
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
  } = list;
  const { mode, formOpen, startCreate, startEdit } = dialog;
  const writable = canWriteActivities(workspace.role);

  const data = state.kind === "ready" ? state.data : undefined;
  const counts = data?.open.counts;
  const countOf = (t: ActivityType) =>
    counts
      ? {
          TASK: counts.task,
          CALL: counts.call,
          MEETING: counts.meeting,
          NOTE: counts.note,
        }[t]
      : undefined;
  const completedItems = data?.completed?.items ?? [];
  const empty =
    data !== undefined &&
    data.open.items.length === 0 &&
    completedItems.length === 0;

  const row = (item: Activity) => (
    <ActivityRow
      key={item.id}
      activity={item}
      writable={writable}
      busy={busyId === item.id}
      selected={
        formOpen && mode.kind === "edit" && mode.activity.id === item.id
      }
      onToggle={(a) => void toggle(a)}
      onOpen={startEdit}
    />
  );

  const createButton = writable ? (
    <Button onClick={startCreate}>
      <Plus className="size-4" aria-hidden="true" />
      Log activity
    </Button>
  ) : undefined;
  const plural = activityTypePlural(type).toLowerCase();

  if (state.kind === "loading")
    return <RecordListSkeleton title="Activities" label="Loading activities" />;
  if (state.kind === "error") {
    return (
      <RecordListError
        title="Activities"
        message={state.message}
        onRetry={() => void load()}
      />
    );
  }

  return (
    <div className="flex flex-1 flex-col">
      <RecordListHeader title="Activities" action={createButton} />
      <RecordListToolbar
        beside="md"
        tabs={
          <SegmentedControl
            variant="underline"
            label="Activity type"
            value={type}
            onChange={(t) => {
              setType(t);
              setNotice(undefined);
            }}
            options={ACTIVITY_TYPES.map((t) => ({
              value: t,
              label: activityTypePlural(t),
              count: countOf(t),
            }))}
          />
        }
      >
        <Select
          aria-label="Assignee"
          value={assignee}
          onChange={(e) => {
            setAssignee(e.target.value);
            setNotice(undefined);
          }}
          className={cn(FILTER, "max-md:col-span-full md:w-48")}
        >
          <option value="">All assignees</option>
          <option value={UNASSIGNED}>Unassigned</option>
          {(assignees ?? []).map((a) => (
            <option key={a.id} value={a.id}>
              {a.email}
            </option>
          ))}
        </Select>
      </RecordListToolbar>
      <RecordListNotice>{notice}</RecordListNotice>
      {empty ? (
        <RecordListEmpty
          icon={ListChecks}
          title={assignee ? `No matching ${plural}` : `No ${plural} yet`}
          hint={
            assignee
              ? "Try a different assignee."
              : writable
                ? "Log one to track your work."
                : "Nobody has logged one yet."
          }
          action={assignee ? undefined : createButton}
        />
      ) : null}
      {data && !empty ? (
        <ActivityGroups
          type={type}
          open={data.open.items}
          completed={completedItems}
        >
          {row}
        </ActivityGroups>
      ) : null}
      <ActivityDialog type={type} assignees={assignees ?? []} dialog={dialog} />
    </div>
  );
}
