import { AlertCircle, type LucideIcon } from "lucide-react";

import { cn } from "cn";

import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import { RecordListHeader } from "@/components/molecules/record-list/header";

/** A failed action on the list, e.g. a refused archive. */
export function RecordListNotice({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p
      role="alert"
      className="mt-4 mb-4 animate-fade-in rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
    >
      {children}
    </p>
  );
}

export function RecordListSkeleton({
  title,
  label,
  totals = false,
}: {
  title: string;
  /** Accessible name, e.g. "Loading orders". */
  label: string;
  /** Leave room for the line of totals under the title. */
  totals?: boolean;
}) {
  return (
    <div className="flex flex-col">
      <RecordListHeader title={title} />
      <div role="status" aria-label={label} className="animate-appear-late">
        {totals ? (
          <div className="flex h-15 items-center md:mt-0.5 md:h-5">
            <Skeleton className="h-4 w-96 max-w-full" />
          </div>
        ) : null}
        <div className="-mx-(--gutter) mt-2 flex h-11 items-center gap-5 border-b px-(--gutter) md:h-10.5">
          {[0, 1, 2, 3].map((tab) => (
            <Skeleton key={tab} className="h-4 w-14" />
          ))}
        </div>
        <div className="-mx-(--gutter) flex flex-col divide-y">
          {[0, 1, 2, 3, 4, 5].map((row) => (
            <div
              key={row}
              className="flex h-17 items-center gap-8 px-(--gutter) md:h-12"
            >
              <span className="flex items-center gap-3">
                <Skeleton className="size-8 rounded-full" />
                <Skeleton className="h-4 w-32" />
              </span>
              <Skeleton className="hidden h-4 w-28 md:block" />
              <Skeleton className="ml-auto h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function RecordListError({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-4">
      <RecordListHeader title={title} />
      <p role="alert" className="flex items-center gap-2 text-sm">
        <AlertCircle
          className="size-4 shrink-0 text-destructive"
          aria-hidden="true"
        />
        {message}
      </p>
      <Button variant="outline" onClick={onRetry}>
        Retry
      </Button>
    </div>
  );
}

/** Two blank rows of a list with the icon of the page in front of them. */
function EmptyPicture({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span
      aria-hidden="true"
      className="relative grid h-24 w-52 place-items-center"
    >
      {["top-0 opacity-70", "bottom-0"].map((place) => (
        <span
          key={place}
          className={cn(
            "absolute inset-x-0 flex h-11 items-center gap-2.5 rounded-lg border bg-card px-3",
            place,
          )}
        >
          <span className="size-6 rounded-full bg-muted" />
          <span className="h-2 w-14 rounded-full bg-muted" />
          <span className="ml-auto h-2 w-7 rounded-full bg-muted" />
        </span>
      ))}
      <span className="relative grid size-12 place-items-center rounded-xl bg-accent text-primary ring-4 ring-card">
        <Icon className="size-6" />
      </span>
    </span>
  );
}

export function RecordListEmpty({
  icon: Icon,
  title,
  hint,
  action,
}: {
  icon: LucideIcon;
  title: string;
  hint: string;
  action?: React.ReactNode;
}) {
  return (
    <div
      role="status"
      className="flex flex-1 animate-fade-up flex-col items-center justify-center gap-3 px-4 py-14 text-center"
    >
      <EmptyPicture icon={Icon} />
      <div className="flex flex-col gap-1">
        <p className="text-base font-medium">{title}</p>
        <p className="max-w-xs text-sm text-muted-foreground">{hint}</p>
      </div>
      {action}
    </div>
  );
}
