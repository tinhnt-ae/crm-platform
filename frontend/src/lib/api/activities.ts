import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import type { Role } from "./workspaces";

export type Activity = components["schemas"]["ActivityResponse"];
export type ActivityInput = components["schemas"]["ActivityRequest"];
export type ActivityPage = components["schemas"]["ActivityPageResponse"];
export type ActivityType = Activity["type"];

/** Tab order. Notes cannot be completed or dated. */
export const ACTIVITY_TYPES: ActivityType[] = [
  "TASK",
  "CALL",
  "MEETING",
  "NOTE",
];

const TYPE_LABELS: Record<ActivityType, string> = {
  TASK: "Task",
  CALL: "Call",
  MEETING: "Meeting",
  NOTE: "Note",
};
const PLURAL_LABELS: Record<ActivityType, string> = {
  TASK: "Tasks",
  CALL: "Calls",
  MEETING: "Meetings",
  NOTE: "Notes",
};
export const activityTypeLabel = (type: ActivityType) => TYPE_LABELS[type];
export const activityTypePlural = (type: ActivityType) => PLURAL_LABELS[type];

/** Only tasks, calls and meetings have a due time and a done state. */
export const isCompletable = (type: ActivityType) => type !== "NOTE";

/** `assignee` is a user id, "unassigned" or "" for anyone. */
export const UNASSIGNED = "unassigned";

/** Most open activities of one type shown at once (the backend caps a page at 100). */
export const OPEN_PAGE_SIZE = 100;
/** Completed activities shown under the open ones. */
export const COMPLETED_PAGE_SIZE = 10;

export const listActivities = (
  workspaceId: string,
  query: {
    type: ActivityType;
    status: "OPEN" | "COMPLETED";
    assignee: string;
    size: number;
  },
) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/activities", {
        params: {
          path: { workspaceId },
          query: {
            type: query.type,
            status: query.status,
            assigneeId:
              query.assignee && query.assignee !== UNASSIGNED
                ? query.assignee
                : undefined,
            unassigned: query.assignee === UNASSIGNED ? true : undefined,
            size: query.size,
          },
        },
      }),
    "Could not load the activities",
  );

export const createActivity = (workspaceId: string, body: ActivityInput) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/activities", {
        params: { path: { workspaceId } },
        body,
      }),
    "Could not log the activity",
  );

export const updateActivity = (
  workspaceId: string,
  activityId: string,
  body: ActivityInput,
) =>
  call(
    () =>
      api.PUT("/api/workspaces/{workspaceId}/activities/{activityId}", {
        params: { path: { workspaceId, activityId } },
        body,
      }),
    "Could not save the activity",
  );

export const setActivityCompleted = (
  workspaceId: string,
  activityId: string,
  completed: boolean,
) =>
  call(
    () =>
      completed
        ? api.POST(
            "/api/workspaces/{workspaceId}/activities/{activityId}/complete",
            { params: { path: { workspaceId, activityId } } },
          )
        : api.POST(
            "/api/workspaces/{workspaceId}/activities/{activityId}/reopen",
            { params: { path: { workspaceId, activityId } } },
          ),
    completed
      ? "Could not complete the activity"
      : "Could not reopen the activity",
  );

export const archiveActivity = (workspaceId: string, activityId: string) =>
  call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/activities/{activityId}", {
        params: { path: { workspaceId, activityId } },
      }),
    "Could not archive the activity",
  );

/**
 * UX hint only, not authorization: whether to show the write controls. Mirrors `ActivityService`
 * (every role but Viewer may write); the backend answers 403 otherwise.
 */
export const canWriteActivities = (role: Role) => role !== "VIEWER";

const pad = (n: number) => String(n).padStart(2, "0");
const localDate = (d: Date) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Local `YYYY-MM-DD` and `HH:mm` of a due time, or empty strings for none. */
export function splitDueAt(dueAt: string | null | undefined) {
  if (!dueAt) return { date: "", time: "" };
  const d = new Date(dueAt);
  return {
    date: localDate(d),
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/** Joins a local date and time into an ISO instant. A date without a time is due at 09:00. */
export function joinDueAt(date: string, time: string): string | null {
  if (!date) return null;
  return new Date(`${date}T${time || "09:00"}:00`).toISOString();
}

export type ActivityGroups = {
  overdue: Activity[];
  today: Activity[];
  upcoming: Activity[];
  undated: Activity[];
};

/** Splits open activities by due time, in the viewer's time zone. Keeps the server order within a group. */
export function groupOpen(items: Activity[], now: Date = new Date()) {
  const today = localDate(now);
  const groups: ActivityGroups = {
    overdue: [],
    today: [],
    upcoming: [],
    undated: [],
  };
  for (const item of items) {
    if (!item.dueAt) groups.undated.push(item);
    else if (item.overdue) groups.overdue.push(item);
    else if (localDate(new Date(item.dueAt)) === today) groups.today.push(item);
    else groups.upcoming.push(item);
  }
  return groups;
}

const TIME = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});
const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
});
const WEEKDAY_DAY = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

/** `3:00 PM` for today, `Tomorrow`, `Fri, Dec 18` within a year and `Dec 11` for the past. */
export function formatDue(dueAt: string, now: Date = new Date()) {
  const due = new Date(dueAt);
  const days = Math.round(
    (new Date(localDate(due)).getTime() - new Date(localDate(now)).getTime()) /
      86_400_000,
  );
  if (days === 0) return TIME.format(due);
  if (days === 1) return "Tomorrow";
  return (days > 1 ? WEEKDAY_DAY : DAY).format(due);
}

/** Plain-language message for a failed activities call, by backend error code. */
export function activityErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  if (result.code === "customer_not_found")
    return "That customer no longer exists or is archived.";
  if (result.code === "contact_not_found")
    return "That contact doesn't belong to the chosen customer.";
  if (result.code === "lead_not_found") return "That lead no longer exists.";
  if (result.code === "deal_not_found") return "That deal no longer exists.";
  if (result.code === "assignee_not_found")
    return "That person is no longer a member of this workspace.";
  if (result.status === 403) return "Your role doesn't allow that.";
  if (result.status === 404)
    return "That activity or workspace no longer exists.";
  return result.message;
}
