import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import {
  useCardMotion,
  type DropPoint,
} from "@/components/organisms/deals/use-card-motion";
import { useMemberChoices } from "@/hooks/use-member-choices";
import {
  BOARD_STAGES,
  changeDealStage,
  dealErrorMessage,
  getBoard,
  moveInBoard,
  stageLabel,
  type Deal,
  type DealBoard,
  type DealStage,
} from "@/lib/api/deals";
import type { Workspace } from "@/lib/api/workspaces";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; board: DealBoard };

/** The pipeline on screen, and moving cards on it by drag and drop or the arrow keys. */
export function useDealBoard(workspace: Workspace) {
  const router = useRouter();
  const { boardRef, captureCards } = useCardMotion();
  const [state, setState] = useState<State>({ kind: "loading" });
  const [owner, setOwner] = useState("");
  const owners = useMemberChoices(workspace.id);
  const [notice, setNotice] = useState<string>();
  const [announcement, setAnnouncement] = useState("");
  const [dragging, setDragging] = useState<Deal>();
  const [overStage, setOverStage] = useState<DealStage>();
  const latest = useRef(0);

  const loaded = useRef(false);
  const load = useCallback(
    async (silent = false) => {
      const request = ++latest.current;
      if (!silent) setState({ kind: "loading" });
      const result = await getBoard(workspace.id, owner);
      if (request !== latest.current) return;
      if (result.ok) {
        loaded.current = true;
        setState({ kind: "ready", board: result.data });
      } else if (result.status === 401) router.replace("/login");
      else if (silent) setNotice(dealErrorMessage(result));
      else setState({ kind: "error", message: dealErrorMessage(result) });
    },
    [workspace.id, owner, router],
  );

  useEffect(() => {
    void load(loaded.current);
  }, [load]);

  /** Moves a card at once and puts it back (by reading the board again) when the server refuses. */
  async function move(deal: Deal, to: DealStage, drop?: DropPoint) {
    if (deal.stage === to) return;
    setNotice(undefined);
    if (drop) captureCards(deal.id, drop);
    setState((s) =>
      s.kind === "ready"
        ? { kind: "ready", board: moveInBoard(s.board, deal.id, to) }
        : s,
    );
    const result = await changeDealStage(workspace.id, deal.id, to);
    if (result.ok) {
      setAnnouncement(`Moved ${deal.title} to ${stageLabel(to)}`);
      await load(true);
    } else {
      if (result.status === 401) router.replace("/login");
      else setNotice(dealErrorMessage(result));
      await load(true);
    }
  }

  async function nudge(deal: Deal, direction: -1 | 1) {
    const next = BOARD_STAGES[BOARD_STAGES.indexOf(deal.stage) + direction];
    if (!next) return;
    await move(deal, next);
    // The card was re-rendered in its new column; keep the keyboard where it was.
    document.querySelector<HTMLElement>(`[data-deal-id="${deal.id}"]`)?.focus();
  }

  function endDrag() {
    setDragging(undefined);
    setOverStage(undefined);
  }

  /** Drops the card being dragged on a stage. */
  function drop(to: DealStage, at: DropPoint) {
    const card = dragging;
    endDrag();
    if (card) void move(card, to, at);
  }

  return {
    boardRef,
    state,
    owner,
    setOwner,
    owners,
    notice,
    setNotice,
    announcement,
    dragging,
    setDragging,
    overStage,
    setOverStage,
    load,
    nudge,
    drop,
    endDrag,
  };
}

export type DealBoardState = ReturnType<typeof useDealBoard>;
