import {
  groupOpen,
  isCompletable,
  type Activity,
  type ActivityType,
} from "@/lib/api/activities";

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
    <section className="animate-fade-up">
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

/** Organism: activities by due date, then the latest completed ones. */
export function ActivityGroups({
  type,
  open,
  completed,
  children: row,
}: {
  type: ActivityType;
  open: Activity[];
  completed: Activity[];
  /** Draws one activity. */
  children: (item: Activity) => React.ReactNode;
}) {
  const groups = groupOpen(open);
  return (
    <div data-entering className="stagger -mx-(--gutter)">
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
      <Group title="Recently completed" items={completed}>
        {row}
      </Group>
    </div>
  );
}
