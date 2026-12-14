package com.crmplatform.activity.infrastructure

import com.crmplatform.activity.domain.ActivityType
import com.crmplatform.common.domain.DB_CLOCK
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "activities")
class ActivityEntity(
  @Id
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var type: ActivityType,
  @Column(nullable = false, length = 200)
  var title: String,
  @Column(columnDefinition = "text")
  var notes: String?,
  @Column(name = "due_at")
  var dueAt: Instant?,
  @Column(name = "customer_id")
  var customerId: UUID?,
  @Column(name = "contact_id")
  var contactId: UUID?,
  @Column(name = "lead_id")
  var leadId: UUID?,
  @Column(name = "deal_id")
  var dealId: UUID?,
  @Column(name = "assignee_id")
  var assigneeId: UUID?,
  @Column(name = "completed_at")
  var completedAt: Instant? = null,
  @Column(name = "archived_at")
  var archivedAt: Instant? = null,
  @Column(name = "created_at", nullable = false, updatable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
  @Column(name = "updated_at", nullable = false)
  var updatedAt: Instant = Instant.now(DB_CLOCK),
)
