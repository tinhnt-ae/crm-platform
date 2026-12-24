import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/atoms/button";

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
      <span className="flex min-h-8 items-center text-sm text-muted-foreground tabular-nums">
        {page * pageSize + 1}-{page * pageSize + count} of {total}
      </span>
      {lastPage > 0 ? (
        <span className="flex gap-2">
          <Button
            variant="outline"
            size="icon"
            aria-label="Previous"
            disabled={page === 0}
            onClick={() => onPage(page - 1)}
          >
            <ChevronLeft />
          </Button>
          <Button
            variant="outline"
            size="icon"
            aria-label="Next"
            disabled={page >= lastPage}
            onClick={() => onPage(page + 1)}
          >
            <ChevronRight />
          </Button>
        </span>
      ) : null}
    </nav>
  );
}
