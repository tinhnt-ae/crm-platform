"use client";

import { PersonName } from "@/components/molecules/person-cell";
import { Amount } from "@/components/molecules/amount";
import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { formatCloseDate, type Deal } from "@/lib/api/deals";
import { cn } from "cn";

type DealCardProps = {
  deal: Deal;
  /** Whether the caller may change deals: the card is then draggable and opens the edit dialog. */
  writable: boolean;
  /** Opens the deal for editing (click, Enter or Space). */
  onOpen: (deal: Deal) => void;
  /** Moves the deal one column left (-1) or right (1) from the keyboard. */
  onNudge: (deal: Deal, direction: -1 | 1) => void;
  onDragStart: (deal: Deal) => void;
  onDragEnd: () => void;
  dragging?: boolean;
  /** The deal is open in the side panel. */
  selected?: boolean;
  /** Id of an element that explains the keyboard controls. */
  hintId: string;
};

/** Molecule: one deal on the pipeline: a card in its column from `md`, a two-line row below it. */
export function DealCard({
  deal,
  writable,
  onOpen,
  onNudge,
  onDragStart,
  onDragEnd,
  dragging,
  selected,
  hintId,
}: DealCardProps) {
  const person = deal.contactName ?? deal.customerName;
  const interactive = writable
    ? {
        role: "button" as const,
        tabIndex: 0,
        "aria-describedby": hintId,
        draggable: true,
        onClick: () => onOpen(deal),
        onDragStart: (event: React.DragEvent) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", deal.id);
          onDragStart(deal);
        },
        onDragEnd,
        onKeyDown: (event: React.KeyboardEvent) => {
          if (event.target !== event.currentTarget) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onOpen(deal);
          } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
            event.preventDefault();
            onNudge(deal, event.key === "ArrowLeft" ? -1 : 1);
          }
        },
      }
    : {};

  return (
    <div
      data-slot="deal-card"
      data-deal-id={deal.id}
      data-selected={selected ? true : undefined}
      {...interactive}
      className={cn(
        "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-0.5 text-sm text-card-foreground outline-none max-md:border-b max-md:px-(--gutter) max-md:py-3 md:rounded-lg md:border md:bg-card md:p-3",
        writable &&
          "cursor-grab transition-[color,background-color,border-color,opacity] hover:border-input focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing max-md:focus-visible:ring-inset",
        selected && "border-primary bg-accent md:bg-accent",
        dragging && "opacity-50",
      )}
    >
      <span className="font-medium wrap-anywhere md:col-span-2">
        {deal.title}
      </span>
      <span className="flex min-w-0 items-center gap-2 text-muted-foreground max-md:row-start-2 md:col-span-2 md:min-h-6">
        <PersonName name={person ?? "Customer"} size="xs" />
        {deal.ownerEmail ? (
          <Avatar
            size="sm"
            name={deal.ownerEmail}
            title={deal.ownerEmail}
            className="md:ml-auto"
          />
        ) : null}
        <span className="sr-only">
          {deal.ownerEmail ? `Owner ${deal.ownerEmail}` : "No owner"}
        </span>
      </span>
      <span className="font-semibold tabular-nums max-md:col-start-2 max-md:row-start-1 max-md:text-right">
        <Amount value={deal.amount} />
      </span>
      {deal.expectedCloseDate ? (
        <span className="text-right text-muted-foreground max-md:col-start-2 max-md:row-start-2">
          <span className="sr-only">Expected close </span>
          <span>{formatCloseDate(deal.expectedCloseDate)}</span>
        </span>
      ) : null}
      {deal.closingSoon ? (
        <Badge
          tone="warning"
          appearance="dot"
          className="col-span-2 max-md:justify-self-end md:mt-1"
        >
          Closing soon
        </Badge>
      ) : null}
    </div>
  );
}
