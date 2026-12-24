import { useLayoutEffect, useRef } from "react";

/** Where the pointer let go of a card. */
export type DropPoint = { x: number; y: number };

const cards = (board: HTMLElement) =>
  board.querySelectorAll<HTMLElement>("[data-deal-id]");

/**
 * Moves the cards of the board to their new places after a drop: the dropped card settles from under
 * the pointer and its neighbours close the gap. Arrow keys skip it, so repeated presses stay instant.
 */
export function useCardMotion() {
  const boardRef = useRef<HTMLDivElement>(null);
  const before = useRef<Map<string, DropPoint>>(undefined);

  /** Call right before the state change that moves the card. */
  function captureCards(droppedId: string, drop: DropPoint) {
    const board = boardRef.current;
    if (
      !board ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    )
      return;
    before.current = new Map(
      [...cards(board)].map((card) => {
        const { left, top, width, height } = card.getBoundingClientRect();
        const id = card.dataset.dealId ?? "";
        return [
          id,
          id === droppedId
            ? { x: drop.x - width / 2, y: drop.y - height / 2 }
            : { x: left, y: top },
        ];
      }),
    );
  }

  useLayoutEffect(() => {
    const from = before.current;
    const board = boardRef.current;
    if (!from || !board) return;
    before.current = undefined;
    const style = getComputedStyle(board);
    for (const card of cards(board)) {
      const old = from.get(card.dataset.dealId ?? "");
      if (!old) continue;
      const { left, top } = card.getBoundingClientRect();
      const [x, y] = [old.x - left, old.y - top];
      if (!x && !y) continue;
      card.animate(
        [{ transform: `translate(${x}px, ${y}px)` }, { transform: "none" }],
        {
          duration: 220,
          easing: style.getPropertyValue("--motion-out") || "ease-out",
        },
      );
    }
  });

  return { boardRef, captureCards };
}
