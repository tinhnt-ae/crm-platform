"use client";

import { Plus } from "lucide-react";

import { Badge } from "@/components/atoms/badge";
import { Button } from "@/components/atoms/button";
import { DealCard } from "@/components/molecules/deal-card";
import {
  formatMoney,
  stageLabel,
  type Deal,
  type DealColumn,
} from "@/lib/api/deals";
import { cn } from "cn";

type KanbanColumnProps = {
  column: DealColumn;
  writable: boolean;
  draggingId?: string;
  /** True while a card is being dragged over this column. */
  over: boolean;
  hintId: string;
  onOpen: (deal: Deal) => void;
  onNudge: (deal: Deal, direction: -1 | 1) => void;
  onDragStart: (deal: Deal) => void;
  onDragEnd: () => void;
  onDragOver: () => void;
  onDrop: () => void;
  onAdd: () => void;
};

/** Organism: one pipeline stage with its count, total, cards and an Add deal button. */
export function KanbanColumn({
  column,
  writable,
  draggingId,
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
              onDrop();
            }
          : undefined
      }
      className={cn(
        "flex min-w-0 flex-col gap-2.5 rounded-2xl bg-muted/70 p-3 transition-shadow duration-150",
        over && "ring-2 ring-ring/60",
      )}
    >
      <header className="flex items-center gap-2 px-1">
        <h3 className="font-semibold">{label}</h3>
        <Badge>{column.count}</Badge>
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">
          {formatMoney(column.total)}
        </span>
      </header>
      {column.deals.map((deal) => (
        <DealCard
          key={deal.id}
          deal={deal}
          writable={writable}
          dragging={draggingId === deal.id}
          hintId={hintId}
          onOpen={onOpen}
          onNudge={onNudge}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
        />
      ))}
      {hidden > 0 ? (
        <p className="px-1 text-sm text-muted-foreground">
          {hidden} more not shown
        </p>
      ) : null}
      {writable ? (
        <Button
          variant="ghost"
          className="justify-start text-muted-foreground"
          onClick={onAdd}
        >
          <Plus className="size-4" aria-hidden="true" />
          Add deal
          <span className="sr-only"> to {label}</span>
        </Button>
      ) : null}
    </section>
  );
}
