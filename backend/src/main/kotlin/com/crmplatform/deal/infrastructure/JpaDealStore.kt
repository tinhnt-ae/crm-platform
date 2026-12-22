package com.crmplatform.deal.infrastructure

import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.deal.domain.BOARD_STAGES
import com.crmplatform.deal.domain.Deal
import com.crmplatform.deal.domain.DealBoard
import com.crmplatform.deal.domain.DealColumn
import com.crmplatform.deal.domain.DealFields
import com.crmplatform.deal.domain.DealFilter
import com.crmplatform.deal.domain.DealPage
import com.crmplatform.deal.domain.DealReferences
import com.crmplatform.deal.domain.DealService
import com.crmplatform.deal.domain.DealStage
import com.crmplatform.deal.domain.DealStageChange
import com.crmplatform.deal.domain.DealStore
import com.crmplatform.lead.domain.LeadStore
import com.crmplatform.workspace.domain.MemberStore
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

internal val ORDER =
  Sort.by(
    Sort.Order.asc("expectedCloseDate").nullsLast(),
    Sort.Order.asc("title"),
    Sort.Order.asc("id"),
  )

@Component
class JpaDealStore(
  private val deals: DealRepository,
  private val history: DealStageHistoryRepository,
  private val reader: DealReader,
) : DealStore {
  @Transactional
  override fun insert(
    workspaceId: UUID,
    fields: DealFields,
  ): Deal {
    val now = Instant.now(DB_CLOCK)
    val row =
      DealEntity(
        UUID.randomUUID(),
        workspaceId,
        fields.title,
        fields.customerId,
        fields.contactId,
        fields.leadId,
        fields.ownerId,
        fields.amount,
        fields.expectedCloseDate,
        DealStage.PROSPECTING,
        null,
        null,
        null,
        now,
        now,
      )
    return reader.withNames(listOf(deals.saveAndFlush(row))).single()
  }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    id: UUID,
  ): Deal? = active(workspaceId, id)?.let { reader.withNames(listOf(it)).single() }

  @Transactional
  override fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Deal? =
    deals
      .findForUpdateByWorkspaceIdAndId(workspaceId, id)
      ?.takeIf { it.archivedAt == null }
      ?.let { reader.withNames(listOf(it)).single() }

  @Transactional
  override fun update(
    workspaceId: UUID,
    id: UUID,
    fields: DealFields,
  ): Deal? {
    val row = active(workspaceId, id) ?: return null
    row.title = fields.title
    row.customerId = fields.customerId
    row.contactId = fields.contactId
    row.leadId = fields.leadId
    row.ownerId = fields.ownerId
    row.amount = fields.amount
    row.expectedCloseDate = fields.expectedCloseDate
    row.updatedAt = Instant.now(DB_CLOCK)
    return reader.withNames(listOf(deals.saveAndFlush(row))).single()
  }

  @Transactional
  override fun changeStage(
    workspaceId: UUID,
    id: UUID,
    stage: DealStage,
    actorId: UUID?,
    now: Instant,
  ): Deal? {
    val row = active(workspaceId, id) ?: return null
    val from = row.stage
    row.stage = stage
    row.wonAt = if (stage == DealStage.WON) now else null
    row.lostAt = if (stage == DealStage.LOST) now else null
    row.updatedAt = now
    history.save(DealStageHistoryEntity(UUID.randomUUID(), workspaceId, id, from, stage, actorId, now))
    return reader.withNames(listOf(deals.saveAndFlush(row))).single()
  }

  @Transactional(readOnly = true)
  override fun history(
    workspaceId: UUID,
    id: UUID,
  ): List<DealStageChange> =
    history.findByWorkspaceIdAndDealIdOrderByChangedAtAscIdAsc(workspaceId, id).map {
      DealStageChange(it.id, it.dealId, it.fromStage, it.toStage, it.changedBy, it.changedAt)
    }

  @Transactional
  override fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean {
    // Locked like update and changeStage, so a concurrent edit is not overwritten with stale values.
    val row = deals.findForUpdateByWorkspaceIdAndId(workspaceId, id) ?: return false
    if (row.archivedAt == null) {
      val now = Instant.now(DB_CLOCK)
      row.archivedAt = now
      row.updatedAt = now
      deals.saveAndFlush(row)
    }
    return true
  }

  @Transactional(readOnly = true)
  override fun list(
    workspaceId: UUID,
    filter: DealFilter,
    page: Int,
    size: Int,
  ): DealPage {
    val base = reader.scoped(workspaceId, filter)
    val withStage = if (filter.stage == null) base else base.and(reader.hasStage(filter.stage))
    val result = deals.findAll(withStage, PageRequest.of(page, size, ORDER))
    val counts = DealStage.entries.associateWith { deals.count(base.and(reader.hasStage(it))) }
    return DealPage(reader.withNames(result.content), page, size, result.totalElements, counts)
  }

  @Transactional(readOnly = true)
  override fun board(
    workspaceId: UUID,
    ownerId: UUID?,
    unassigned: Boolean,
    cardCap: Int,
    monthStart: Instant,
    monthEnd: Instant,
  ): DealBoard {
    val totals = deals.columnTotals(workspaceId, ownerId, unassigned).associate { it[0] as DealStage to it }
    val filter = DealFilter(null, ownerId, unassigned, null, null)
    val columns =
      BOARD_STAGES.map { stage ->
        val row = totals[stage]
        val cards =
          deals.findAll(
            reader.scoped(workspaceId, filter).and(reader.hasStage(stage)),
            PageRequest.of(0, cardCap, ORDER),
          )
        DealColumn(
          stage,
          (row?.get(1) as Long?) ?: 0L,
          (row?.get(2) as BigDecimal?) ?: BigDecimal.ZERO,
          reader.withNames(cards.content),
        )
      }
    val open = deals.openTotals(workspaceId).single()
    return DealBoard(
      columns,
      open[0] as Long,
      open[1] as BigDecimal,
      deals.wonAmount(workspaceId, monthStart, monthEnd),
    )
  }

  private fun active(
    workspaceId: UUID,
    id: UUID,
  ): DealEntity? = deals.findByWorkspaceIdAndId(workspaceId, id)?.takeIf { it.archivedAt == null }

  override fun names(
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String> {
    if (ids.isEmpty()) return emptyMap()
    return deals.findNamesByWorkspaceIdAndIdIn(workspaceId, ids).associate { it.id to it.title }
  }
}

@Configuration
class DealBeans {
  @Bean
  fun dealService(
    deals: DealStore,
    customers: CustomerStore,
    contacts: ContactStore,
    leads: LeadStore,
    members: MemberStore,
    users: UserDirectory,
    access: WorkspaceAccess,
    audit: AuditTrail,
  ) = DealService(deals, DealReferences(customers, contacts, leads, members), users, access, DB_CLOCK, audit)
}
