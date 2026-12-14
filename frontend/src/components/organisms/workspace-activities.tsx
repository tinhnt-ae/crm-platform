"use client";

import { AlertCircle, ListChecks, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { Card, CardContent } from "@/components/atoms/card";
import { Dialog, DialogContent } from "@/components/atoms/dialog";
import { Select } from "@/components/atoms/select";
import { SegmentedControl } from "@/components/atoms/segmented-control";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  ActivityForm,
  type ActivityCustomerChoice,
} from "@/components/molecules/activity-form";
import type { OwnerChoice } from "@/components/molecules/lead-form";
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
  title: string;
  items: Activity[];
  children: (item: Activity) => React.ReactNode;
}) {
  if (items.length === 0) return null;
  return (
    <Card animate className="gap-0 py-0">
      <div className="flex items-center gap-2 border-b px-4 py-3">
        <h3 className="text-sm font-semibold">{title}</h3>
        <Badge>{items.length}</Badge>
      </div>
      <ul className="divide-y">{items.map(children)}</ul>
    </Card>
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
      onToggle={(a) => void toggle(a)}
      onOpen={startEdit}
    />
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
        <SegmentedControl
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
        <div className="ml-auto flex items-center gap-2">
          <Select
            aria-label="Assignee"
            value={assignee}
            onChange={(e) => {
              setAssignee(e.target.value);
              setNotice(undefined);
            }}
            className="h-8 w-auto text-sm"
          >
            <option value="">Assigned to: Anyone</option>
            <option value={UNASSIGNED}>Assigned to: Unassigned</option>
            {(assignees ?? []).map((a) => (
              <option key={a.id} value={a.id}>
                Assigned to: {a.email}
              </option>
            ))}
          </Select>
          {writable ? (
            <Button onClick={startCreate}>
              <Plus className="size-4" aria-hidden="true" />
              Log activity
            </Button>
          ) : null}
        </div>
      </div>
      {notice ? (
        <p
          role="alert"
          className="flex animate-fade-up items-center gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
          {notice}
        </p>
      ) : null}
      {state.kind === "loading" ? (
        <div
          role="status"
          aria-label="Loading activities"
          className="flex flex-col gap-4"
        >
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
        </div>
      ) : null}
      {state.kind === "error" ? (
        <Card animate className="w-full max-w-md">
          <CardContent className="flex flex-col items-start gap-4">
            <p role="alert" className="flex items-center gap-2 text-sm">
              <AlertCircle
                className="size-4 shrink-0 text-destructive"
                aria-hidden="true"
              />
              {state.message}
            </p>
            <Button variant="outline" size="lg" onClick={() => void load()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : null}
      {empty ? (
        <Card animate className="w-full max-w-md">
          <CardContent className="flex flex-col items-start gap-4">
            <span
              aria-hidden="true"
              className="grid size-10 place-items-center rounded-full bg-accent text-accent-foreground"
            >
              <ListChecks className="size-5" />
            </span>
            <p className="text-sm text-muted-foreground">
              {writable
                ? `No ${activityTypePlural(type).toLowerCase()} yet. Log the first one to keep track of your work with customers.`
                : `No ${activityTypePlural(type).toLowerCase()} yet. Someone who can edit activities needs to log the first one.`}
            </p>
            {writable ? (
              <Button size="lg" onClick={startCreate}>
                Log activity
              </Button>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
      {groups ? (
        <div className="flex animate-fade-in flex-col gap-4">
          {(Object.keys(GROUP_TITLES) as (keyof typeof GROUP_TITLES)[]).map(
            (key) => (
              <Group key={key} title={GROUP_TITLES[key]} items={groups[key]}>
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
          description="A task, call, meeting or note. Only the title is required."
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
