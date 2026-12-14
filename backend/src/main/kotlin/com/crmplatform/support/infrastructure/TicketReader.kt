package com.crmplatform.support.infrastructure

import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.support.domain.Ticket
import com.crmplatform.support.domain.TicketFilter
import com.crmplatform.support.domain.TicketMessage
import com.crmplatform.support.domain.TicketStatus
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Component
import java.time.Instant
import java.util.UUID

/** Query building and row mapping shared by the ticket store's reads. */
@Component
class TicketReader(
  private val customerStore: CustomerStore,
  private val contactStore: ContactStore,
) {
  /** Workspace, not archived, plus the priority, assignee, customer and search filters (never the status filter). */
  fun scoped(
    workspaceId: UUID,
    filter: TicketFilter,
  ): Specification<TicketEntity> {
    var spec =
      Specification<TicketEntity> { root, _, cb ->
        cb.and(cb.equal(root.get<UUID>("workspaceId"), workspaceId), cb.isNull(root.get<Instant>("archivedAt")))
      }
    filter.priority?.let { p -> spec = spec.and { root, _, cb -> cb.equal(root.get<Any>("priority"), p) } }
    filter.assigneeId?.let { a -> spec = spec.and { root, _, cb -> cb.equal(root.get<UUID>("assigneeId"), a) } }
    filter.customerId?.let { c -> spec = spec.and { root, _, cb -> cb.equal(root.get<UUID>("customerId"), c) } }
    if (filter.unassigned) spec = spec.and { root, _, cb -> cb.isNull(root.get<UUID>("assigneeId")) }
    filter.search?.takeIf { it.isNotEmpty() }?.let { text ->
      val pattern =
        "%" +
          text
            .lowercase()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_") + "%"
      spec = spec.and { root, _, cb -> cb.like(cb.lower(root.get<String>("subject")), pattern, '\\') }
    }
    return spec
  }

  fun hasStatus(s: TicketStatus) = Specification<TicketEntity> { r, _, cb -> cb.equal(r.get<Any>("status"), s) }

  /** Customer and contact names come from their stores, scoped to the workspace, in two queries. */
  fun withNames(rows: List<TicketEntity>): List<Ticket> {
    if (rows.isEmpty()) return emptyList()
    val workspaceId = rows.first().workspaceId
    val customers = customerStore.names(workspaceId, rows.map { it.customerId }.toSet())
    val contacts = contactStore.names(workspaceId, rows.mapNotNull { it.contactId }.toSet())
    return rows.map { it.toDomain(customers[it.customerId], it.contactId?.let(contacts::get)) }
  }

  fun toDomain(row: TicketMessageEntity): TicketMessage =
    TicketMessage(row.id, row.workspaceId, row.ticketId, row.authorId, row.body, row.createdAt)

  private fun TicketEntity.toDomain(
    customerName: String?,
    contactName: String?,
  ) = Ticket(
    id,
    workspaceId,
    subject,
    description,
    customerId,
    contactId,
    assigneeId,
    status,
    priority,
    resolvedAt,
    closedAt,
    createdAt,
    updatedAt,
    customerName,
    contactName,
  )
}
