import { cn } from "cn";

/** Size of a search box or filter in the toolbar; add a width from `md`. */
export const FILTER = "h-8 rounded-md max-md:h-10 md:shrink-0 md:text-sm";

export function RecordListHeader({
  title,
  action,
}: {
  title: string;
  /** The page's one primary action. */
  action?: React.ReactNode;
}) {
  return (
    <div className="flex min-h-10 items-center justify-between gap-3 md:min-h-8">
      <h2 className="text-xl font-semibold tracking-tight">{title}</h2>
      {action ? <div className="animate-fade-in">{action}</div> : null}
    </div>
  );
}

/** Key figures of a list as one line of text under its title. */
export function RecordListTotals({
  totals,
  className,
}: {
  totals: { label: string; value: string }[];
  className?: string;
}) {
  return (
    <dl
      className={cn(
        "flex animate-fade-in flex-wrap gap-x-5 text-sm whitespace-nowrap max-md:flex-col md:mt-0.5",
        className,
      )}
    >
      {totals.map(({ label, value }) => (
        <div key={label} className="flex flex-row-reverse justify-end gap-1">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const BESIDE = {
  never: { root: "", tabs: "", filters: "" },
  md: {
    root: "md:flex-row md:items-center md:justify-between md:gap-5",
    tabs: "md:-mb-px md:mx-0 md:border-b-0 md:px-0",
    filters: "md:py-0",
  },
  xl: {
    root: "xl:flex-row xl:items-center xl:justify-between xl:gap-5",
    tabs: "xl:-mb-px xl:mx-0 xl:border-b-0 xl:px-0",
    filters: "xl:py-0",
  },
};

export function RecordListToolbar({
  tabs,
  beside = "never",
  children,
}: {
  /** An underline `SegmentedControl`. */
  tabs: React.ReactNode;
  /** Width from which the filters fit beside the tabs instead of on a row of their own. */
  beside?: keyof typeof BESIDE;
  /** Search box and filters. */
  children?: React.ReactNode;
}) {
  const layout = BESIDE[beside];
  return (
    <div
      className={cn(
        "-mx-(--gutter) mt-2 flex animate-fade-in flex-col border-b px-(--gutter)",
        layout.root,
      )}
    >
      <div
        className={cn(
          "min-w-0",
          children
            ? cn("-mx-(--gutter) border-b px-(--gutter)", layout.tabs)
            : "-mb-px",
        )}
      >
        {tabs}
      </div>
      {children ? (
        <div
          className={cn(
            "grid grid-cols-2 items-center gap-2 py-2.5 md:flex md:flex-wrap",
            layout.filters,
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
