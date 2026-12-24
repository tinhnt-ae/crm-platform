import { Skeleton } from "@/components/atoms/skeleton";
import { RecordListHeader } from "@/components/molecules/record-list";

/** Placeholder of the members page while it loads. */
export function MembersSkeleton() {
  return (
    <div className="flex flex-col">
      <RecordListHeader title="Members" />
      <div
        role="status"
        aria-label="Loading members"
        className="animate-appear-late"
      >
        <Skeleton className="mt-1 h-4 w-20" />
        <div className="-mx-(--gutter) mt-3 flex flex-col divide-y border-t">
          {[0, 1, 2].map((row) => (
            <div
              key={row}
              className="flex h-14 items-center gap-3 px-(--gutter)"
            >
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-4 w-56 max-w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
