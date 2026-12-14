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
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select d from DealEntity d where d.workspaceId = :workspaceId and d.id = :id")
  fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): DealEntity?

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): DealEntity?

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

  @Query(
    "select count(d), coalesce(sum(d.amount), 0) from DealEntity d where d.workspaceId = :workspaceId " +
      "and d.archivedAt is null and d.stage in (com.crmplatform.deal.domain.DealStage.PROSPECTING, " +
      "com.crmplatform.deal.domain.DealStage.QUALIFIED, com.crmplatform.deal.domain.DealStage.PROPOSAL, " +
      "com.crmplatform.deal.domain.DealStage.NEGOTIATION)",
  )
  fun openTotals(workspaceId: UUID): List<Array<Any>>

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
