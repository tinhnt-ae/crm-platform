package com.crmplatform.activity.domain

import java.time.Instant
import java.util.UUID

enum class ActivityType { TASK, CALL, MEETING, NOTE }

/** OPEN and COMPLETED only apply to types that can be completed; notes are always open. */
enum class ActivityStatus { OPEN, COMPLETED }

data class Activity(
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
  val assigneeId: UUID?,
  val completedAt: Instant?,
  val createdAt: Instant,
  val updatedAt: Instant,
  /** Filled in by the store: the name of the contact, customer, lead or deal the activity points at. */
  val relatedName: String? = null,
  /** Filled in by the service. */
  val assigneeEmail: String? = null,
  val overdue: Boolean = false,
)

/** Validated, normalized activity fields. Completion is never part of them. */
data class ActivityFields(
  val type: ActivityType,
  val title: String,
  val notes: String?,
  val dueAt: Instant?,
  val customerId: UUID?,
  val contactId: UUID?,
  val leadId: UUID?,
  val dealId: UUID?,
  val assigneeId: UUID?,
)

/** [unassigned] and [assigneeId] are mutually exclusive; [search] is already trimmed. */
data class ActivityFilter(
  val type: ActivityType?,
  val status: ActivityStatus?,
  val assigneeId: UUID?,
  val unassigned: Boolean,
  val customerId: UUID?,
  val contactId: UUID?,
  val leadId: UUID?,
  val dealId: UUID?,
  val search: String?,
)

data class ActivityPage(
  val items: List<Activity>,
  val page: Int,
  val size: Int,
  val total: Long,
  /** Counts per type for the same other filters, ignoring the type filter. */
  val counts: Map<ActivityType, Long>,
)
