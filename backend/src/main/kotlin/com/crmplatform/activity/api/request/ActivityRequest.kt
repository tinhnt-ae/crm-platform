package com.crmplatform.activity.api.request

import com.crmplatform.activity.domain.ActivityType
import java.time.Instant
import java.util.UUID

/** Rules (required type and title, lengths, reference membership) are enforced in the domain. */
data class ActivityRequest(
  val type: ActivityType? = null,
  val title: String? = null,
  val notes: String? = null,
  val dueAt: Instant? = null,
  val customerId: UUID? = null,
  val contactId: UUID? = null,
  val leadId: UUID? = null,
  val dealId: UUID? = null,
  val assigneeId: UUID? = null,
)
