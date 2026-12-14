package com.crmplatform.support.domain

import java.time.Instant
import java.util.UUID

enum class TicketStatus { OPEN, IN_PROGRESS, WAITING, RESOLVED, CLOSED }

enum class TicketPriority { LOW, MEDIUM, HIGH, URGENT }

data class Ticket(
  val id: UUID,
  val workspaceId: UUID,
  val subject: String,
  val description: String?,
  val customerId: UUID,
  val contactId: UUID?,
  val assigneeId: UUID?,
  val status: TicketStatus,
  val priority: TicketPriority,
  val resolvedAt: Instant?,
  val closedAt: Instant?,
  val createdAt: Instant,
  val updatedAt: Instant,
  /** Filled in by the store (names) and the service (assignee email). */
  val customerName: String? = null,
  val contactName: String? = null,
  val assigneeEmail: String? = null,
)

/** Validated, normalized ticket fields. The status is never part of them: only a status change moves a ticket. */
data class TicketFields(
  val subject: String,
  val description: String?,
  val customerId: UUID,
  val contactId: UUID?,
  val assigneeId: UUID?,
  val priority: TicketPriority,
)

/** Messages are append-only: there is no way to change or remove one. */
data class TicketMessage(
  val id: UUID,
  val workspaceId: UUID,
  val ticketId: UUID,
  val authorId: UUID?,
  val body: String,
  val createdAt: Instant,
  val authorEmail: String? = null,
)

/** [unassigned] and [assigneeId] are mutually exclusive; [search] is already trimmed. */
data class TicketFilter(
  val status: TicketStatus?,
  val priority: TicketPriority?,
  val assigneeId: UUID?,
  val unassigned: Boolean,
  val customerId: UUID?,
  val search: String?,
)

data class TicketPage(
  val items: List<Ticket>,
  val page: Int,
  val size: Int,
  val total: Long,
  /** Counts per status for the same filters, ignoring the status filter. */
  val counts: Map<TicketStatus, Long>,
)
