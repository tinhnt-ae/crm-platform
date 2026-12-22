package com.crmplatform.support.domain

import java.time.Instant
import java.util.UUID

/**
 * Persistence port for tickets and their messages. Every operation is scoped to a workspace and ignores
 * archived tickets.
 */
interface TicketStore {
  fun insert(
    workspaceId: UUID,
    fields: TicketFields,
  ): Ticket

  fun find(
    workspaceId: UUID,
    id: UUID,
  ): Ticket?

  /** Like [find] but locks the row until the transaction ends. */
  fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Ticket?

  fun update(
    workspaceId: UUID,
    id: UUID,
    fields: TicketFields,
  ): Ticket?

  /** Sets the status and the resolved/closed timestamps that go with it. Null when not an active ticket. */
  fun changeStatus(
    workspaceId: UUID,
    id: UUID,
    status: TicketStatus,
    now: Instant,
  ): Ticket?

  /** Idempotent. Returns false when the ticket is not in the workspace. */
  fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean

  /** Most recently updated first, then id. [page] is zero-based. */
  fun list(
    workspaceId: UUID,
    filter: TicketFilter,
    page: Int,
    size: Int,
  ): TicketPage

  fun addMessage(
    workspaceId: UUID,
    ticketId: UUID,
    authorId: UUID?,
    body: String,
    now: Instant,
  ): TicketMessage

  /** Oldest first. */
  fun messages(
    workspaceId: UUID,
    ticketId: UUID,
  ): List<TicketMessage>
}
