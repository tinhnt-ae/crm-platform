import { AlertCircle, type LucideIcon } from "lucide-react";
import * as React from "react";
import { cn } from "cn";

import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";

/*
 * Molecules: the parts every list page is made of, in the order they appear: header, toolbar, notice,
 * table or empty state, pages. They sit directly on the sheet of `AppShell` and use its `--gutter` to
 * run edge to edge. Never fetches.
 */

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
      {action}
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
        "flex flex-wrap gap-x-5 text-sm whitespace-nowrap max-md:flex-col md:mt-0.5",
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
        "-mx-(--gutter) mt-2 flex flex-col border-b px-(--gutter)",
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
      <div role="status" aria-label={label}>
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
              <Skeleton className="h-4 w-40" />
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
      className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-14 text-center"
    >
      <span
        aria-hidden="true"
        className="grid size-10 place-items-center rounded-lg bg-muted text-muted-foreground"
      >
        <Icon className="size-5" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-base font-medium">{title}</p>
        <p className="max-w-xs text-sm text-muted-foreground">{hint}</p>
      </div>
      {action}
    </div>
  );
}

const EDGE = "max-md:p-0 md:first:pl-(--gutter) md:last:pr-(--gutter)";

/**
 * The table of a list page. Below `md` each row is a grid of its own, so set `max-md:grid-cols-*` on
 * `RecordRow` and place each `RecordCell` in it. Changing `display` drops the table semantics, hence
 * the explicit roles.
 */
export function RecordTable({
  head,
  children,
}: {
  /** `RecordHead` cells. */
  head: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="-mx-(--gutter)">
      <Table role="table" className="max-md:block">
        <TableHeader role="rowgroup" className="max-md:sr-only">
          <TableRow role="row" className="hover:bg-transparent">
            {head}
          </TableRow>
        </TableHeader>
        <TableBody role="rowgroup" className="max-md:block">
          {children}
        </TableBody>
      </Table>
    </div>
  );
}

export function RecordHead({
  className,
  ...props
}: React.ComponentProps<typeof TableHead>) {
  return (
    <TableHead role="columnheader" className={cn(EDGE, className)} {...props} />
  );
}

export function RecordRow({
  className,
  selected = false,
  ...props
}: React.ComponentProps<typeof TableRow> & {
  /** The record is open in the side panel. */
  selected?: boolean;
}) {
  return (
    <TableRow
      role="row"
      data-selected={selected ? true : undefined}
      className={cn(
        "max-md:grid max-md:gap-x-3 max-md:gap-y-0.5 max-md:px-(--gutter) max-md:py-3",
        className,
      )}
      {...props}
    />
  );
}

export function RecordCell({
  className,
  ...props
}: React.ComponentProps<typeof TableCell>) {
  return <TableCell role="cell" className={cn(EDGE, className)} {...props} />;
}

export function RecordListPages({
  label,
  page,
  pageSize,
  count,
  total,
  onPage,
}: {
  /** Accessible name, e.g. "Order pages". */
  label: string;
  page: number;
  pageSize: number;
  /** Records on this page. */
  count: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1);
  return (
    <nav
      aria-label={label}
      className="-mx-(--gutter) flex items-center justify-between gap-3 border-t px-(--gutter) pt-3"
    >
      <span className="text-sm text-muted-foreground">
        Showing {page * pageSize + 1}-{page * pageSize + count} of {total}
      </span>
      <span className="flex gap-2">
        <Button
          variant="outline"
          disabled={page === 0}
          onClick={() => onPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          disabled={page >= lastPage}
          onClick={() => onPage(page + 1)}
        >
          Next
        </Button>
      </span>
    </nav>
  );
}
