import { call, type ApiResult } from "./call";
import { api } from "./client";
import type { components } from "./schema";
import type { Role } from "./workspaces";

export type Deal = components["schemas"]["DealResponse"];
export type DealInput = components["schemas"]["DealRequest"];
export type DealBoard = components["schemas"]["DealBoardResponse"];
export type DealColumn = components["schemas"]["DealColumnResponse"];
export type DealStage = Deal["stage"];

/** The pipeline columns, left to right. LOST deals are not on the board. */
export const BOARD_STAGES: DealStage[] = [
  "PROSPECTING",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
];
/** Every stage a deal can be moved to. */
export const DEAL_STAGES: DealStage[] = [...BOARD_STAGES, "LOST"];

const STAGE_LABELS: Record<DealStage, string> = {
  PROSPECTING: "Prospecting",
  QUALIFIED: "Qualified",
  PROPOSAL: "Proposal",
  NEGOTIATION: "Negotiation",
  WON: "Won",
  LOST: "Lost",
};
export const stageLabel = (stage: DealStage) => STAGE_LABELS[stage];

/** `owner` is a user id, "unassigned" or "" for anyone. */
export const UNASSIGNED = "unassigned";

export const getBoard = (workspaceId: string, owner: string) =>
  call(
    () =>
      api.GET("/api/workspaces/{workspaceId}/deals/board", {
        params: {
          path: { workspaceId },
          query: {
            ownerId: owner && owner !== UNASSIGNED ? owner : undefined,
            unassigned: owner === UNASSIGNED ? true : undefined,
          },
        },
      }),
    "Could not load the deals",
  );

export const createDeal = (workspaceId: string, body: DealInput) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/deals", {
        params: { path: { workspaceId } },
        body,
      }),
    "Could not add the deal",
  );

export const updateDeal = (
  workspaceId: string,
  dealId: string,
  body: DealInput,
) =>
  call(
    () =>
      api.PUT("/api/workspaces/{workspaceId}/deals/{dealId}", {
        params: { path: { workspaceId, dealId } },
        body,
      }),
    "Could not save the deal",
  );

export const changeDealStage = (
  workspaceId: string,
  dealId: string,
  stage: DealStage,
) =>
  call(
    () =>
      api.POST("/api/workspaces/{workspaceId}/deals/{dealId}/stage", {
        params: { path: { workspaceId, dealId } },
        body: { stage },
      }),
    "Could not move the deal",
  );

export const archiveDeal = (workspaceId: string, dealId: string) =>
  call(
    () =>
      api.DELETE("/api/workspaces/{workspaceId}/deals/{dealId}", {
        params: { path: { workspaceId, dealId } },
      }),
    "Could not archive the deal",
  );

/**
 * UX hint only, not authorization: whether to show the write controls. Mirrors `DealService`
 * (every role but Viewer may write); the backend answers 403 otherwise.
 */
export const canWriteDeals = (role: Role) => role !== "VIEWER";

const moneyFormat = (fractionDigits: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
const WHOLE = moneyFormat(0);
const CENTS = moneyFormat(2);
/** `$4,200` for whole amounts and `$4,200.50` otherwise. */
export const formatMoney = (amount: number | null | undefined) => {
  const value = amount ?? 0;
  return (Number.isInteger(value) ? WHOLE : CENTS).format(value);
};

const SHORT_FROM = 1_000_000;
const SHORT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  notation: "compact",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
  // Cut, not rounded: $999,999,999.99 must not read as $1B.
  roundingMode: "trunc",
});
/** `$1.25M` or `$999.99M` from a million up, and the full amount below that. For tight places only. */
export const formatMoneyShort = (amount: number | null | undefined) =>
  Math.abs(amount ?? 0) >= SHORT_FROM
    ? SHORT.format(amount ?? 0)
    : formatMoney(amount);

const SHORT_DATE = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "2-digit",
  timeZone: "UTC",
});
/** `Jan 15` from a `YYYY-MM-DD` date, without shifting it by the viewer's time zone. */
export const formatCloseDate = (date: string) =>
  SHORT_DATE.format(new Date(`${date}T00:00:00Z`));

/** Moves a card between columns in a board copy and keeps the column counts and totals in step. */
export function moveInBoard(
  board: DealBoard,
  dealId: string,
  to: DealStage,
): DealBoard {
  const card = board.columns
    .flatMap((c) => c.deals)
    .find((d) => d.id === dealId);
  if (!card || card.stage === to) return board;
  const amount = card.amount ?? 0;
  const moved = { ...card, stage: to, closingSoon: false };
  return {
    ...board,
    columns: board.columns.map((column) => {
      if (column.stage === card.stage) {
        return {
          ...column,
          count: column.count - 1,
          total: column.total - amount,
          deals: column.deals.filter((d) => d.id !== dealId),
        };
      }
      if (column.stage === to) {
        return {
          ...column,
          count: column.count + 1,
          total: column.total + amount,
          deals: [moved, ...column.deals],
        };
      }
      return column;
    }),
  };
}

/** Plain-language message for a failed deals call, by backend error code. */
export function dealErrorMessage(
  result: Extract<ApiResult<unknown>, { ok: false }>,
): string {
  if (result.code === "customer_archived")
    return "That customer is archived. Choose another one.";
  if (result.code === "customer_not_found")
    return "That customer no longer exists.";
  if (result.code === "contact_not_found")
    return "That contact doesn't belong to the chosen customer.";
  if (result.code === "lead_not_found") return "That lead no longer exists.";
  if (result.code === "owner_not_found")
    return "That owner is no longer a member of this workspace.";
  if (result.status === 403) return "Your role doesn't allow that.";
  if (result.status === 404) return "That deal or workspace no longer exists.";
  return result.message;
}
