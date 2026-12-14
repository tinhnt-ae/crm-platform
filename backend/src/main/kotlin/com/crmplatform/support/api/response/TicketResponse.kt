package com.crmplatform.support.api.response

import com.crmplatform.support.domain.TicketPriority
import com.crmplatform.support.domain.TicketStatus
import java.time.Instant
import java.util.UUID

data class TicketResponse(
  val id: UUID,
  val workspaceId: UUID,
  val subject: String,
  val description: String?,
  val customerId: UUID,
  val customerName: String?,
  val contactId: UUID?,
  val contactName: String?,
  val assigneeId: UUID?,
  val assigneeEmail: String?,
  val status: TicketStatus,
  val priority: TicketPriority,
  val resolvedAt: Instant?,
  val closedAt: Instant?,
  val createdAt: Instant,
  val updatedAt: Instant,
)
