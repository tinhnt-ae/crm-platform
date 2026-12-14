import {
  Check,
  FileText,
  ListChecks,
  Phone,
  Video,
  type LucideIcon,
} from "lucide-react";

import {
  formatDue,
  isCompletable,
  type Activity,
  type ActivityType,
} from "@/lib/api/activities";
import { cn } from "cn";

const ICONS: Record<ActivityType, LucideIcon> = {
  TASK: ListChecks,
  CALL: Phone,
  MEETING: Video,
  NOTE: FileText,
};

type ActivityRowProps = {
  activity: Activity;
  writable: boolean;
  /** Disables the checkbox while its request is in flight. */
  busy: boolean;
  onToggle: (activity: Activity) => void;
  onOpen: (activity: Activity) => void;
};

/** One activity: a done checkbox (not for notes), type icon, title with what it relates to, and the due time. */
export function ActivityRow({
  activity,
  writable,
  busy,
  onToggle,
  onOpen,
}: ActivityRowProps) {
  const Icon = ICONS[activity.type];
  const done = activity.completed;
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      {isCompletable(activity.type) ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${done ? "Reopen" : "Complete"} ${activity.title}`}
          disabled={!writable || busy}
          onClick={() => onToggle(activity)}
          className={cn(
            "grid size-5 shrink-0 place-items-center rounded-md border outline-none transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60",
            done
              ? "border-primary bg-primary text-primary-foreground"
              : "border-input bg-card hover:border-ring",
          )}
        >
          {done ? <Check className="size-3.5" aria-hidden="true" /> : null}
        </button>
      ) : (
        <span className="size-5 shrink-0" aria-hidden="true" />
      )}
      <span
        aria-hidden="true"
        className="grid size-8 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground"
      >
        <Icon className="size-4" />
      </span>
      <button
        type="button"
        onClick={() => onOpen(activity)}
        className="flex min-w-0 flex-1 flex-col rounded-md text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span
          className={cn(
            "truncate text-sm font-medium",
            done && "text-muted-foreground line-through",
          )}
        >
          {activity.title}
        </span>
        <span className="truncate text-sm text-muted-foreground">
          {activity.relatedName ?? "Internal"}
          {activity.assigneeEmail ? ` · ${activity.assigneeEmail}` : ""}
        </span>
      </button>
      {activity.dueAt ? (
        <span
          className={cn(
            "shrink-0 text-sm",
            activity.overdue ? "text-destructive" : "text-muted-foreground",
          )}
        >
          {activity.overdue ? <span className="sr-only">Overdue: </span> : null}
          {formatDue(activity.dueAt)}
        </span>
      ) : null}
    </li>
  );
}
