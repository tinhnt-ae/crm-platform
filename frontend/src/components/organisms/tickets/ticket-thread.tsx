import { Avatar } from "@/components/atoms/avatar";
import { Button } from "@/components/atoms/button";
import { Skeleton } from "@/components/atoms/skeleton";
import { timeFormat } from "@/components/organisms/tickets/ticket-time";
import type { TicketMessage } from "@/lib/api/tickets";

export type Thread =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; messages: TicketMessage[] };

/** Organism: the messages of a ticket, oldest first. */
export function TicketThread({
  thread,
  canReply,
  onRetry,
}: {
  thread: Thread;
  canReply: boolean;
  onRetry: () => void;
}) {
  return (
    <>
      {thread.kind === "loading" ? (
        <div
          role="status"
          aria-label="Loading messages"
          className="flex animate-appear-late flex-col gap-3"
        >
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : null}
      {thread.kind === "error" ? (
        <div className="flex flex-col items-start gap-3">
          <p role="alert" className="animate-fade-in text-sm text-destructive">
            {thread.message}
          </p>
          <Button variant="outline" onClick={() => onRetry()}>
            Retry
          </Button>
        </div>
      ) : null}
      {thread.kind === "ready" ? (
        thread.messages.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No messages yet.
            {canReply ? " Write the first reply below." : ""}
          </p>
        ) : (
          <ol aria-label="Messages" className="flex flex-col gap-4">
            {thread.messages.map((m) => (
              <li key={m.id} className="flex animate-fade-up gap-3">
                <Avatar name={m.authorEmail ?? "?"} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                    <span className="font-medium">
                      {m.authorEmail ?? "Former member"}
                    </span>
                    <time
                      dateTime={m.createdAt}
                      className="text-xs text-muted-foreground"
                    >
                      {timeFormat.format(new Date(m.createdAt))}
                    </time>
                  </p>
                  <p className="text-sm break-words whitespace-pre-wrap">
                    {m.body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )
      ) : null}
    </>
  );
}
