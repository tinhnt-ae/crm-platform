"use client";

import { Plus } from "lucide-react";

import { Amount } from "@/components/molecules/amount";
import { Button } from "@/components/atoms/button";
import { DealCard } from "@/components/molecules/deal-card";
import type { DropPoint } from "@/components/organisms/deals/use-card-motion";
import { stageLabel, type Deal, type DealColumn } from "@/lib/api/deals";
import { cn } from "cn";

type KanbanColumnProps = {
  column: DealColumn;
  writable: boolean;
  draggingId?: string;
  /** The deal open in the side panel. */
  openId?: string;
  /** True while a card is being dragged over this column. */
  over: boolean;
  hintId: string;
  onOpen: (deal: Deal) => void;
  onNudge: (deal: Deal, direction: -1 | 1) => void;
  onDragStart: (deal: Deal) => void;
  onDragEnd: () => void;
  onDragOver: () => void;
  /** Gets where the pointer let go. */
  onDrop: (at: DropPoint) => void;
  onAdd: () => void;
};

/** Organism: one pipeline stage: a column from `md`, a group of rows below it. */
export function KanbanColumn({
  column,
  writable,
  draggingId,
  openId,
  over,
  hintId,
  onOpen,
  onNudge,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onAdd,
}: KanbanColumnProps) {
  const label = stageLabel(column.stage);
  const hidden = column.count - column.deals.length;
  return (
    <section
      aria-label={`${label}, ${column.count} deals`}
      data-stage={column.stage}
      onDragOver={
        writable
          ? (event) => {
              event.preventDefault();
              onDragOver();
            }
          : undefined
      }
      onDrop={
        writable
          ? (event) => {
              event.preventDefault();
              onDrop({ x: event.clientX, y: event.clientY });
            }
          : undefined
      }
      className={cn(
        "flex min-w-0 animate-fade-up flex-col transition-colors md:gap-2 md:px-3 md:pt-2 md:pb-5",
        over && "bg-accent/60",
      )}
    >
      <header
        className={cn(
          "flex items-center gap-1.5 text-sm max-md:border-b max-md:bg-muted/60 max-md:py-1 max-md:pl-(--gutter) md:flex-wrap md:gap-y-0",
          writable ? "max-md:pr-2" : "max-md:pr-(--gutter)",
        )}
      >
        <h3 className="font-semibold">{label}</h3>
        <span className="text-muted-foreground tabular-nums">
          {column.count}
        </span>
        <span className="text-muted-foreground tabular-nums max-md:ml-auto md:order-last md:w-full">
          <Amount value={column.total} />
        </span>
        {writable ? (
          <Button
            variant="ghost"
            size="icon"
            aria-label={`Add deal to ${label}`}
            className="text-muted-foreground max-md:size-10 md:-mr-2 md:ml-auto"
            onClick={onAdd}
          >
            <Plus className="size-4" aria-hidden="true" />
          </Button>
        ) : null}
      </header>
      {column.deals.map((deal) => (
        <DealCard
          key={deal.id}
          deal={deal}
          writable={writable}
          dragging={draggingId === deal.id}
          selected={openId === deal.id}
          hintId={hintId}
          onOpen={onOpen}
          onNudge={onNudge}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
      ))}
      {hidden > 0 ? (
        <p className="text-sm text-muted-foreground max-md:px-(--gutter) max-md:py-3">
          {hidden} more not shown
        </p>
      ) : null}
    </section>
  );
}
