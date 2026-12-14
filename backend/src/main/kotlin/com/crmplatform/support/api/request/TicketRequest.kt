package com.crmplatform.support.api.request

import com.crmplatform.support.domain.TicketPriority
import java.util.UUID

/** Rules (required subject and customer, lengths, reference membership) are enforced in the domain. */
data class TicketRequest(
  val subject: String? = null,
  val description: String? = null,
  val customerId: UUID? = null,
  val contactId: UUID? = null,
  val assigneeId: UUID? = null,
  val priority: TicketPriority? = null,
)
