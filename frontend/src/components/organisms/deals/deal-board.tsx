import { cn } from "cn";

import { Skeleton } from "@/components/atoms/skeleton";
import { KanbanColumn } from "@/components/organisms/deals/kanban-column";
import type { DealBoardState } from "@/components/organisms/deals/use-deal-board";
import {
  BOARD_STAGES,
  type Deal,
  type DealBoard,
  type DealColumn,
  type DealStage,
} from "@/lib/api/deals";

const HINT_ID = "deal-keyboard-hint";

/**
 * Stages side by side from `md`, scrolling when they do not fit; stacked below it. `relative` keeps
 * the cards' screen reader text inside the scrolling area.
 */
const BOARD =
  "relative -mx-(--gutter) flex flex-1 flex-col md:-mb-5 md:grid md:grid-cols-[repeat(5,minmax(12.5rem,1fr))] md:divide-x md:overflow-x-auto md:px-3";

/** Placeholder of the board while it loads. */
export function DealBoardSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading deals"
      className={cn(BOARD, "animate-appear-late")}
    >
      {BOARD_STAGES.map((stage) => (
        <div
          key={stage}
          className="flex flex-col gap-2 px-(--gutter) py-3 md:px-3"
        >
          <Skeleton className="h-5 w-28" />
          <Skeleton className="h-22 w-full rounded-lg" />
          <Skeleton className="h-22 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

/** Organism: the stages of the pipeline with their cards. */
export function DealBoard({
  columns,
  board,
  writable,
  openId,
  onOpen,
  onAdd,
}: {
  columns: DealColumn[];
  board: DealBoardState;
  writable: boolean;
  /** The deal open in the side panel. */
  openId?: string;
  onOpen: (deal: Deal) => void;
  onAdd: (stage: DealStage) => void;
}) {
  const {
    boardRef,
    dragging,
    setDragging,
    overStage,
    setOverStage,
    nudge,
    drop,
    endDrag,
  } = board;
  return (
    <>
      {writable ? (
        <p id={HINT_ID} className="sr-only">
          Press Enter to edit this deal. Use the left and right arrow keys to
          move it to another stage.
        </p>
      ) : null}
      <div ref={boardRef} data-entering className={cn(BOARD, "stagger")}>
        {columns.map((column) => (
          <KanbanColumn
            key={column.stage}
            column={column}
            writable={writable}
            draggingId={dragging?.id}
            openId={openId}
            over={
              overStage === column.stage && dragging?.stage !== column.stage
            }
            hintId={HINT_ID}
            onOpen={onOpen}
            onNudge={(deal, direction) => void nudge(deal, direction)}
            onDragStart={setDragging}
            onDragEnd={endDrag}
            onDragOver={() => setOverStage(column.stage)}
            onDrop={(at) => drop(column.stage, at)}
            onAdd={() => onAdd(column.stage)}
          />
        ))}
      </div>
    </>
  );
}
