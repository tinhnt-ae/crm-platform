import { Check } from "lucide-react";

import { Assignee } from "@/components/molecules/assignee";
import { formatDue, isCompletable, type Activity } from "@/lib/api/activities";
import { cn } from "cn";

type ActivityRowProps = {
  activity: Activity;
  writable: boolean;
  /** Disables the checkbox while its request is in flight. */
  busy: boolean;
  /** The activity is open in the side panel. */
  selected?: boolean;
  onToggle: (activity: Activity) => void;
  onOpen: (activity: Activity) => void;
};

/**
 * One activity: a done checkbox (not for notes), title with what it relates to, and the due time. The
 * title button covers the whole row, with the checkbox above it.
 */
export function ActivityRow({
  activity,
  writable,
  busy,
  selected,
  onToggle,
  onOpen,
}: ActivityRowProps) {
  const done = activity.completed;
  return (
    <li
      data-selected={selected ? true : undefined}
      className="relative flex animate-fade-in items-center gap-3 border-b px-(--gutter) py-2.5 text-sm transition-colors hover:bg-muted/50 data-selected:bg-accent"
    >
      {isCompletable(activity.type) ? (
        <button
          type="button"
          role="checkbox"
          aria-checked={done}
          aria-label={`${done ? "Reopen" : "Complete"} ${activity.title}`}
          disabled={!writable || busy}
          onClick={() => onToggle(activity)}
          className={cn(
            "relative z-10 grid size-5 shrink-0 place-items-center rounded-md border outline-none after:absolute after:-inset-3 transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-60",
            done
              ? "border-primary bg-primary text-primary-foreground"
              : "border-input bg-card hover:border-ring",
          )}
        >
          {done ? (
            <Check className="size-3.5 animate-pop-in" aria-hidden="true" />
          ) : null}
        </button>
      ) : null}
      <button
        type="button"
        onClick={() => onOpen(activity)}
        className="flex min-w-0 flex-1 flex-col rounded-md text-left after:absolute after:inset-0 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span
          className={cn(
            "truncate font-medium transition-colors",
            done && "text-muted-foreground line-through",
          )}
        >
          {activity.title}
        </span>
        <span className="truncate text-muted-foreground">
          {activity.relatedName ?? "Internal"}
        </span>
      </button>
      {activity.assigneeEmail ? (
        // Above the title button that covers the row, so the tooltip works.
        <span
          className="relative z-10 inline-flex"
          onClick={() => onOpen(activity)}
        >
          <Assignee email={activity.assigneeEmail} />
        </span>
      ) : null}
      {activity.dueAt ? (
        <span
          className={cn(
            "shrink-0",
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
