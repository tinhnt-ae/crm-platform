package com.crmplatform.deal.infrastructure

import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.deal.domain.DealStage
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

@Entity
@Table(name = "deals")
class DealEntity(
  @Id
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(nullable = false, length = 200)
  var title: String,
  @Column(name = "customer_id", nullable = false)
  var customerId: UUID,
  @Column(name = "contact_id")
  var contactId: UUID?,
  @Column(name = "lead_id")
  var leadId: UUID?,
  @Column(name = "owner_id")
  var ownerId: UUID?,
  @Column(precision = 12, scale = 2)
  var amount: BigDecimal?,
  @Column(name = "expected_close_date")
  var expectedCloseDate: LocalDate?,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var stage: DealStage,
  @Column(name = "won_at")
  var wonAt: Instant? = null,
  @Column(name = "lost_at")
  var lostAt: Instant? = null,
  @Column(name = "archived_at")
  var archivedAt: Instant? = null,
  @Column(name = "created_at", nullable = false, updatable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
  @Column(name = "updated_at", nullable = false)
  var updatedAt: Instant = Instant.now(DB_CLOCK),
)

@Entity
@Table(name = "deal_stage_history")
class DealStageHistoryEntity(
  @Id
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(name = "deal_id", nullable = false, updatable = false)
  var dealId: UUID,
  @Enumerated(EnumType.STRING)
  @Column(name = "from_stage", nullable = false, length = 16)
  var fromStage: DealStage,
  @Enumerated(EnumType.STRING)
  @Column(name = "to_stage", nullable = false, length = 16)
  var toStage: DealStage,
  @Column(name = "changed_by")
  var changedBy: UUID?,
  @Column(name = "changed_at", nullable = false)
  var changedAt: Instant,
)
