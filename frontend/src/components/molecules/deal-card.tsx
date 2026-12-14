"use client";

import { CalendarDays } from "lucide-react";

import { Avatar } from "@/components/atoms/avatar";
import { Badge } from "@/components/atoms/badge";
import { formatCloseDate, formatMoney, type Deal } from "@/lib/api/deals";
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
  /** Id of an element that explains the keyboard controls. */
  hintId: string;
};

/** Molecule: one deal on the pipeline. Title, contact, amount, close date and owner. */
export function DealCard({
  deal,
  writable,
  onOpen,
  onNudge,
  onDragStart,
  onDragEnd,
  dragging,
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
      {...interactive}
      className={cn(
        "flex flex-col gap-2 rounded-xl bg-card p-3 text-card-foreground shadow-sm ring-1 ring-foreground/10 outline-none transition-[opacity,box-shadow] duration-150",
        writable &&
          "cursor-grab hover:shadow-md focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing",
        dragging && "opacity-50",
      )}
    >
      <div className="flex flex-col">
        <span className="font-medium">{deal.title}</span>
        {person ? (
          <span className="text-sm text-muted-foreground">{person}</span>
        ) : null}
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[15px] font-semibold tabular-nums">
          {formatMoney(deal.amount)}
        </span>
        {deal.stage === "WON" ? (
          <Badge tone="success">Won</Badge>
        ) : deal.closingSoon ? (
          <Badge tone="warning">Closing soon</Badge>
        ) : null}
      </div>
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Avatar size="sm" name={deal.ownerEmail} />
        <span className="sr-only">
          {deal.ownerEmail ? `Owner ${deal.ownerEmail}` : "No owner"}
        </span>
        {deal.expectedCloseDate ? (
          <>
            <CalendarDays className="size-4" aria-hidden="true" />
            <span>
              <span className="sr-only">Expected close </span>
              {formatCloseDate(deal.expectedCloseDate)}
            </span>
          </>
        ) : null}
      </div>
    </div>
  );
}
