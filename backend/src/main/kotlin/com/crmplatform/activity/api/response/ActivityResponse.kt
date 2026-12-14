package com.crmplatform.activity.api.response

import com.crmplatform.activity.domain.ActivityType
import java.time.Instant
import java.util.UUID

data class ActivityResponse(
  val id: UUID,
  val workspaceId: UUID,
  val type: ActivityType,
  val title: String,
  val notes: String?,
  val dueAt: Instant?,
  val customerId: UUID?,
  val contactId: UUID?,
  val leadId: UUID?,
  val dealId: UUID?,
  val relatedName: String?,
  val assigneeId: UUID?,
  val assigneeEmail: String?,
  val completed: Boolean,
  val completedAt: Instant?,
  val overdue: Boolean,
  val createdAt: Instant,
  val updatedAt: Instant,
)
