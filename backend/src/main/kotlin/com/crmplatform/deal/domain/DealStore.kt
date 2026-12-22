package com.crmplatform.deal.domain

import java.time.Instant
import java.util.UUID

/** Persistence port for deals. Every operation is scoped to a workspace and ignores archived deals. */
interface DealStore {
  fun insert(
    workspaceId: UUID,
    fields: DealFields,
  ): Deal

  fun find(
    workspaceId: UUID,
    id: UUID,
  ): Deal?

  /** Like [find] but locks the row until the transaction ends. */
  fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Deal?

  fun update(
    workspaceId: UUID,
    id: UUID,
    fields: DealFields,
  ): Deal?

  /** Moves the deal, sets or clears won/lost timestamps and appends one history row. Null when not an active deal. */
  fun changeStage(
    workspaceId: UUID,
    id: UUID,
    stage: DealStage,
    actorId: UUID?,
    now: Instant,
  ): Deal?

  /** Oldest first. */
  fun history(
    workspaceId: UUID,
    id: UUID,
  ): List<DealStageChange>

  /** Idempotent. Returns false when the deal is not in the workspace. */
  fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean

  /** Sorted by expected close date (none last), then title, then id. [page] is zero-based. */
  fun list(
    workspaceId: UUID,
    filter: DealFilter,
    page: Int,
    size: Int,
  ): DealPage

  /** [ownerId] / [unassigned] filter the columns only; the open and won-this-month totals are workspace-wide. */
  fun board(
    workspaceId: UUID,
    ownerId: UUID?,
    unassigned: Boolean,
    cardCap: Int,
    monthStart: Instant,
    monthEnd: Instant,
  ): DealBoard

  /** Display names for the given ids, scoped to the workspace. Ids that are not in the workspace are absent. */
  fun names(
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String>
}
