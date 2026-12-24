"use client";

import { ListChecks, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Button } from "@/components/atoms/button";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Select } from "@/components/atoms/select";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import {
  ActivityForm,
  type ActivityCustomerChoice,
} from "@/components/molecules/activity-form";
import type { OwnerChoice } from "@/components/molecules/lead-form";
import {
  FILTER,
  RecordListEmpty,
  RecordListError,
  RecordListHeader,
  RecordListNotice,
  RecordListSkeleton,
  RecordListToolbar,
} from "@/components/molecules/record-list";
import { ActivityRow } from "@/components/organisms/activity-row";
import {
  ACTIVITY_TYPES,
  activityErrorMessage,
  activityTypeLabel,
  activityTypePlural,
  archiveActivity,
  canWriteActivities,
  COMPLETED_PAGE_SIZE,
  createActivity,
  groupOpen,
  isCompletable,
  listActivities,
  OPEN_PAGE_SIZE,
  setActivityCompleted,
  UNASSIGNED,
  updateActivity,
  type Activity,
  type ActivityInput,
  type ActivityPage,
  type ActivityType,
} from "@/lib/api/activities";
import type { ApiResult } from "@/lib/api/call";
import { listCustomerChoices } from "@/lib/api/contacts";
import { listMembers } from "@/lib/api/members";
import type { Workspace } from "@/lib/api/workspaces";
import { cn } from "cn";

type Data = { open: ActivityPage; completed: ActivityPage | null };

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; data: Data };

type Mode =
  { kind: "idle" } | { kind: "create" } | { kind: "edit"; activity: Activity };

const GROUP_TITLES = {
  overdue: "Overdue",
  today: "Today",
  upcoming: "Upcoming",
  undated: "No due date",
} as const;

function Group({
  title,
  items,
  children,
}: {
  /** Left out where grouping by due date means nothing, i.e. for notes. */
  title?: string;
  items: Activity[];
  children: (item: Activity) => React.ReactNode;
}) {
  if (items.length === 0) return null;
  return (
    <section>
      {title ? (
        <h3 className="flex h-9 items-center gap-1.5 border-b bg-muted/60 px-(--gutter) text-sm font-semibold">
          {title}
          <span className="font-normal text-muted-foreground tabular-nums">
            {items.length}
          </span>
        </h3>
      ) : null}
      <ul>{items.map(children)}</ul>
    </section>
  );
}

/**
 * Organism: the activities of a workspace, one tab per type. Open ones are grouped Overdue, Today,
 * Upcoming and No due date; the latest completed ones follow. Create and edit happen in a dialog.
 * Write controls are a convenience for roles that may write; the backend enforces every action, so
 * a refused one just reports the error and the list is read again.
 */
export function WorkspaceActivities({ workspace }: { workspace: Workspace }) {
  const router = useRouter();
  const [type, setType] = useState<ActivityType>("TASK");
  const [assignee, setAssignee] = useState("");
  const [state, setState] = useState<State>({ kind: "loading" });
  const [assignees, setAssignees] = useState<OwnerChoice[] | null>(null);
  const [customers, setCustomers] = useState<ActivityCustomerChoice[]>([]);
  const [mode, setMode] = useState<Mode>({ kind: "idle" });
  // `open` closes the dialog at once; `mode` is kept until the exit animation ends.
  const [open, setOpen] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [busyId, setBusyId] = useState<string>();
  const latest = useRef(0);
  const writable = canWriteActivities(workspace.role);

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

  const loaded = useRef(false);
  useEffect(() => {
    void load(loaded.current);
    loaded.current = true;
  }, [load]);

  useEffect(() => {
    let cancelled = false;
    void listMembers(workspace.id).then((result) => {
      if (cancelled) return;
      setAssignees(
        result.ok
          ? result.data.map((m) => ({ id: m.userId, email: m.email }))
          : null,
      );
    });
    return () => {
      cancelled = true;
    };
  }, [workspace.id]);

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
  const groups = data ? groupOpen(data.open.items) : undefined;
  const completedItems = data?.completed?.items ?? [];
  const empty =
    data !== undefined &&
    data.open.items.length === 0 &&
    completedItems.length === 0;
  const formOpen = open && mode.kind !== "idle";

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
                ? "Log the first one to keep track of your work with customers."
                : "Someone who can edit activities needs to log the first one."
          }
          action={assignee ? undefined : createButton}
        />
      ) : null}
      {groups && !empty ? (
        <div className="-mx-(--gutter)">
          {(Object.keys(GROUP_TITLES) as (keyof typeof GROUP_TITLES)[]).map(
            (key) => (
              <Group
                key={key}
                title={isCompletable(type) ? GROUP_TITLES[key] : undefined}
                items={groups[key]}
              >
                {row}
              </Group>
            ),
          )}
          <Group title="Recently completed" items={completedItems}>
            {row}
          </Group>
        </div>
      ) : null}
      <Dialog
        open={formOpen}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          if (!isOpen) setMode({ kind: "idle" });
        }}
      >
        <DialogContent
          title={
            mode.kind === "edit"
              ? `Edit ${activityTypeLabel(mode.activity.type).toLowerCase()}`
              : "Log an activity"
          }
          placement={mode.kind === "edit" ? "side" : "center"}
          className={mode.kind === "edit" ? "max-w-xl" : undefined}
          description={
            mode.kind === "edit"
              ? undefined
              : "A task, call, meeting or note. Only the title is required."
          }
        >
          {mode.kind === "create" ? (
            <ActivityForm
              label="Log an activity"
              submitLabel="Log activity"
              customers={customers}
              assignees={assignees ?? []}
              initialType={type}
              onSubmit={save}
              onCancel={() => setOpen(false)}
            />
          ) : null}
          {mode.kind === "edit" ? (
            <ActivityForm
              key={mode.activity.id}
              label="Edit activity"
              submitLabel="Save activity"
              customers={
                customers.some((c) => c.id === mode.activity.customerId) ||
                !mode.activity.customerId
                  ? customers
                  : [
                      {
                        id: mode.activity.customerId,
                        name: mode.activity.relatedName ?? "Customer",
                      },
                      ...customers,
                    ]
              }
              assignees={assignees ?? []}
              initial={mode.activity}
              onSubmit={save}
              onArchive={archive}
              onCancel={() => setOpen(false)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
