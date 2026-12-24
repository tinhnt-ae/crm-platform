"use client";

import { useEffect, useState } from "react";
import { cn } from "cn";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/atoms/table";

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
  // Rows follow each other only when the page opens; a row added later comes in at once.
  const [entering, setEntering] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setEntering(false), 500);
    return () => {
      clearTimeout(timer);
      // Next.js keeps a page it leaves and shows it again later.
      setEntering(true);
    };
  }, []);

  return (
    <div className="-mx-(--gutter)">
      <Table role="table" className="max-md:block">
        <TableHeader role="rowgroup" className="max-md:sr-only">
          <TableRow role="row" className="hover:bg-transparent">
            {head}
          </TableRow>
        </TableHeader>
        <TableBody
          role="rowgroup"
          data-entering={entering ? true : undefined}
          className="stagger max-md:block"
        >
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
        "animate-fade-up max-md:grid max-md:gap-x-3 max-md:gap-y-0.5 max-md:px-(--gutter) max-md:py-3",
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
