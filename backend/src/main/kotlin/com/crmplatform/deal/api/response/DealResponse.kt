package com.crmplatform.deal.api.response

import com.crmplatform.deal.domain.DealStage
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

data class DealResponse(
  val id: UUID,
  val workspaceId: UUID,
  val title: String,
  val customerId: UUID,
  val customerName: String?,
  val contactId: UUID?,
  val contactName: String?,
  val leadId: UUID?,
  val ownerId: UUID?,
  val ownerEmail: String?,
  val amount: BigDecimal?,
  val expectedCloseDate: LocalDate?,
  val stage: DealStage,
  val closingSoon: Boolean,
  val wonAt: Instant?,
  val lostAt: Instant?,
  val createdAt: Instant,
  val updatedAt: Instant,
)
