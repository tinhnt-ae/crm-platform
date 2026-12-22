package com.crmplatform.support.infrastructure

import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.support.domain.Ticket
import com.crmplatform.support.domain.TicketFields
import com.crmplatform.support.domain.TicketFilter
import com.crmplatform.support.domain.TicketMessage
import com.crmplatform.support.domain.TicketPage
import com.crmplatform.support.domain.TicketReferences
import com.crmplatform.support.domain.TicketService
import com.crmplatform.support.domain.TicketStatus
import com.crmplatform.support.domain.TicketStore
import com.crmplatform.workspace.domain.MemberStore
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

private val ORDER = Sort.by(Sort.Order.desc("updatedAt"), Sort.Order.desc("id"))

@Component
class JpaTicketStore(
  private val tickets: TicketRepository,
  private val messages: TicketMessageRepository,
  private val reader: TicketReader,
) : TicketStore {
  @Transactional
  override fun insert(
    workspaceId: UUID,
    fields: TicketFields,
  ): Ticket {
    val now = Instant.now(DB_CLOCK)
    val row =
      TicketEntity(
        UUID.randomUUID(),
        workspaceId,
        fields.subject,
        fields.description,
        fields.customerId,
        fields.contactId,
        fields.assigneeId,
        TicketStatus.OPEN,
        fields.priority,
        createdAt = now,
        updatedAt = now,
      )
    return reader.withNames(listOf(tickets.saveAndFlush(row))).single()
  }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    id: UUID,
  ): Ticket? = active(workspaceId, id)?.let { reader.withNames(listOf(it)).single() }

  @Transactional
  override fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Ticket? =
    tickets
      .findForUpdateByWorkspaceIdAndId(workspaceId, id)
      ?.takeIf { it.archivedAt == null }
      ?.let { reader.withNames(listOf(it)).single() }

  @Transactional
  override fun update(
    workspaceId: UUID,
    id: UUID,
    fields: TicketFields,
  ): Ticket? {
    val row = active(workspaceId, id) ?: return null
    row.subject = fields.subject
    row.description = fields.description
    row.customerId = fields.customerId
    row.contactId = fields.contactId
    row.assigneeId = fields.assigneeId
    row.priority = fields.priority
    row.updatedAt = Instant.now(DB_CLOCK)
    return reader.withNames(listOf(tickets.saveAndFlush(row))).single()
  }

  @Transactional
  override fun changeStatus(
    workspaceId: UUID,
    id: UUID,
    status: TicketStatus,
    now: Instant,
  ): Ticket? {
    val row = active(workspaceId, id) ?: return null
    row.status = status
    when (status) {
      TicketStatus.RESOLVED -> {
        row.resolvedAt = now
        row.closedAt = null
      }

      TicketStatus.CLOSED -> {
        row.closedAt = now
      }

      else -> {
        row.resolvedAt = null
        row.closedAt = null
      }
    }
    row.updatedAt = now
    return reader.withNames(listOf(tickets.saveAndFlush(row))).single()
  }

  @Transactional
  override fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean {
    // Locked like update and changeStatus, so a concurrent edit or message is serialized with the archive.
    val row = tickets.findForUpdateByWorkspaceIdAndId(workspaceId, id) ?: return false
    if (row.archivedAt == null) {
      val now = Instant.now(DB_CLOCK)
      row.archivedAt = now
      row.updatedAt = now
      tickets.saveAndFlush(row)
    }
    return true
  }

  @Transactional(readOnly = true)
  override fun list(
    workspaceId: UUID,
    filter: TicketFilter,
    page: Int,
    size: Int,
  ): TicketPage {
    val base = reader.scoped(workspaceId, filter)
    val withStatus = if (filter.status == null) base else base.and(reader.hasStatus(filter.status))
    val result = tickets.findAll(withStatus, PageRequest.of(page, size, ORDER))
    val counts = TicketStatus.entries.associateWith { tickets.count(base.and(reader.hasStatus(it))) }
    return TicketPage(reader.withNames(result.content), page, size, result.totalElements, counts)
  }

  @Transactional
  override fun addMessage(
    workspaceId: UUID,
    ticketId: UUID,
    authorId: UUID?,
    body: String,
    now: Instant,
  ): TicketMessage {
    val row = messages.saveAndFlush(TicketMessageEntity(UUID.randomUUID(), workspaceId, ticketId, authorId, body, now))
    // A message is activity: it moves the ticket up the default "most recently updated" order.
    tickets.findByWorkspaceIdAndId(workspaceId, ticketId)?.let {
      it.updatedAt = now
      tickets.saveAndFlush(it)
    }
    return reader.toDomain(row)
  }

  @Transactional(readOnly = true)
  override fun messages(
    workspaceId: UUID,
    ticketId: UUID,
  ): List<TicketMessage> =
    messages
      .findByWorkspaceIdAndTicketIdOrderByCreatedAtAscIdAsc(workspaceId, ticketId)
      .map(reader::toDomain)

  private fun active(
    workspaceId: UUID,
    id: UUID,
  ): TicketEntity? = tickets.findByWorkspaceIdAndId(workspaceId, id)?.takeIf { it.archivedAt == null }
}

@Configuration
class TicketBeans {
  @Bean
  fun ticketService(
    tickets: TicketStore,
    customers: CustomerStore,
    contacts: ContactStore,
    members: MemberStore,
    users: UserDirectory,
    access: WorkspaceAccess,
    audit: AuditTrail,
  ) = TicketService(
    tickets,
    TicketReferences(customers, contacts, members),
    users,
    access,
    DB_CLOCK,
    audit,
  )
}
