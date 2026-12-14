package com.crmplatform.deal.domain

import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

enum class DealStage { PROSPECTING, QUALIFIED, PROPOSAL, NEGOTIATION, WON, LOST }

/** Stages shown as pipeline columns, in order. LOST deals are only reachable through the list. */
val BOARD_STAGES =
  listOf(DealStage.PROSPECTING, DealStage.QUALIFIED, DealStage.PROPOSAL, DealStage.NEGOTIATION, DealStage.WON)

/** Stages that count as an open (not yet won or lost) deal. */
val OPEN_STAGES = listOf(DealStage.PROSPECTING, DealStage.QUALIFIED, DealStage.PROPOSAL, DealStage.NEGOTIATION)

data class Deal(
  val id: UUID,
  val workspaceId: UUID,
  val title: String,
  val customerId: UUID,
  val contactId: UUID?,
  val leadId: UUID?,
  val ownerId: UUID?,
  val amount: BigDecimal?,
  val expectedCloseDate: LocalDate?,
  val stage: DealStage,
  val wonAt: Instant?,
  val lostAt: Instant?,
  val createdAt: Instant,
  val updatedAt: Instant,
  /** Filled in by the store (names) and the service (owner email, closing soon). */
  val customerName: String? = null,
  val contactName: String? = null,
  val ownerEmail: String? = null,
  val closingSoon: Boolean = false,
)

/** Validated, normalized deal fields. The stage is never part of them: only a stage change moves a deal. */
data class DealFields(
  val title: String,
  val customerId: UUID,
  val contactId: UUID?,
  val leadId: UUID?,
  val ownerId: UUID?,
  val amount: BigDecimal?,
  val expectedCloseDate: LocalDate?,
)

data class DealStageChange(
  val id: UUID,
  val dealId: UUID,
  val fromStage: DealStage,
  val toStage: DealStage,
  val changedBy: UUID?,
  val changedAt: Instant,
)

/** [unassigned] and [ownerId] are mutually exclusive; [search] is already trimmed. */
data class DealFilter(
  val stage: DealStage?,
  val ownerId: UUID?,
  val unassigned: Boolean,
  val customerId: UUID?,
  val search: String?,
)

data class DealPage(
  val items: List<Deal>,
  val page: Int,
  val size: Int,
  val total: Long,
  /** Counts per stage for the same owner, customer and search filters, ignoring the stage filter. */
  val counts: Map<DealStage, Long>,
)

data class DealColumn(
  val stage: DealStage,
  /** Full number and amount of the column's deals; [deals] holds at most the card cap. */
  val count: Long,
  val total: BigDecimal,
  val deals: List<Deal>,
)

data class DealBoard(
  val columns: List<DealColumn>,
  /** Workspace-wide, ignoring the owner filter. */
  val openCount: Long,
  val openAmount: BigDecimal,
  val wonThisMonthAmount: BigDecimal,
)
