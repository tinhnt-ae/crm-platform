package com.crmplatform.support.infrastructure

import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.support.domain.TicketPriority
import com.crmplatform.support.domain.TicketStatus
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "tickets")
class TicketEntity(
  @Id
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(nullable = false, length = 200)
  var subject: String,
  @Column(columnDefinition = "text")
  var description: String?,
  @Column(name = "customer_id", nullable = false)
  var customerId: UUID,
  @Column(name = "contact_id")
  var contactId: UUID?,
  @Column(name = "assignee_id")
  var assigneeId: UUID?,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var status: TicketStatus,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var priority: TicketPriority,
  @Column(name = "resolved_at")
  var resolvedAt: Instant? = null,
  @Column(name = "closed_at")
  var closedAt: Instant? = null,
  @Column(name = "archived_at")
  var archivedAt: Instant? = null,
  @Column(name = "created_at", nullable = false, updatable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
  @Column(name = "updated_at", nullable = false)
  var updatedAt: Instant = Instant.now(DB_CLOCK),
)

@Entity
@Table(name = "ticket_messages")
class TicketMessageEntity(
  @Id
  @Column(updatable = false)
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(name = "ticket_id", nullable = false, updatable = false)
  var ticketId: UUID,
  @Column(name = "author_id", updatable = false)
  var authorId: UUID?,
  @Column(nullable = false, length = 5000, updatable = false)
  var body: String,
  @Column(name = "created_at", nullable = false, updatable = false)
  var createdAt: Instant,
)
