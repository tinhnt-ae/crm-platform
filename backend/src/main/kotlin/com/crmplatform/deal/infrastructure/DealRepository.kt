package com.crmplatform.deal.infrastructure

import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import java.time.Instant
import java.util.UUID

interface DealRepository :
  JpaRepository<DealEntity, UUID>,
  JpaSpecificationExecutor<DealEntity> {
  /** Id and display name only, so the name lookup does not load whole rows. */
  fun findNamesByWorkspaceIdAndIdIn(
    workspaceId: UUID,
    ids: Collection<UUID>,
  ): List<DealNameRow>

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  fun findForUpdateByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): DealEntity?

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): DealEntity?

  // Kept as @Query: grouped aggregate that derived methods cannot express.
  @Query(
    "select d.stage, count(d), coalesce(sum(d.amount), 0) from DealEntity d " +
      "where d.workspaceId = :workspaceId and d.archivedAt is null " +
      "and (:unassigned = false or d.ownerId is null) and (:ownerId is null or d.ownerId = :ownerId) group by d.stage",
  )
  fun columnTotals(
    workspaceId: UUID,
    ownerId: UUID?,
    unassigned: Boolean,
  ): List<Array<Any>>

  // Kept as @Query: aggregate over the open stages.
  @Query(
    "select count(d), coalesce(sum(d.amount), 0) from DealEntity d where d.workspaceId = :workspaceId " +
      "and d.archivedAt is null and d.stage in (com.crmplatform.deal.domain.DealStage.PROSPECTING, " +
      "com.crmplatform.deal.domain.DealStage.QUALIFIED, com.crmplatform.deal.domain.DealStage.PROPOSAL, " +
      "com.crmplatform.deal.domain.DealStage.NEGOTIATION)",
  )
  fun openTotals(workspaceId: UUID): List<Array<Any>>

  // Kept as @Query: sum over a date range.
  @Query(
    "select coalesce(sum(d.amount), 0) from DealEntity d where d.workspaceId = :workspaceId and d.archivedAt is null " +
      "and d.stage = com.crmplatform.deal.domain.DealStage.WON and d.wonAt >= :from and d.wonAt < :to",
  )
  fun wonAmount(
    workspaceId: UUID,
    from: Instant,
    to: Instant,
  ): java.math.BigDecimal
}

interface DealStageHistoryRepository : JpaRepository<DealStageHistoryEntity, UUID> {
  fun findByWorkspaceIdAndDealIdOrderByChangedAtAscIdAsc(
    workspaceId: UUID,
    dealId: UUID,
  ): List<DealStageHistoryEntity>
}

interface DealNameRow {
  val id: UUID
  val title: String
}
