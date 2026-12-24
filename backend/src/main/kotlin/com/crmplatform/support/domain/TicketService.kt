package com.crmplatform.support.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.audit.domain.changedFields
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.util.UUID

const val TICKET_SUBJECT_MAX = 200
const val TICKET_DESCRIPTION_MAX = 10_000
const val TICKET_MESSAGE_MAX = 5_000
const val TICKET_SEARCH_MAX = 100
const val TICKET_PAGE_SIZE_MAX = 100

/**
 * Ticket rules. Everyone in a workspace may read; Owner, Admin, Sales and Support may write; Viewer may not.
 * A ticket belongs to an active customer of the workspace; its contact (of that customer) and assignee (a member)
 * are optional. The status changes only through [changeStatus]. Messages are append-only and refused on closed tickets.
 */
@Transactional
class TicketService(
  private val tickets: TicketStore,
  private val references: TicketReferences,
  private val users: UserDirectory,
  private val access: WorkspaceAccess,
  private val clock: Clock,
  private val audit: AuditTrail,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
    filter: TicketFilter,
    page: Int,
    size: Int,
  ): TicketPage {
    access.require(workspaceId, actorId, Role.VIEWER)
    val problem =
      when {
        page < 0 || size < 1 || size > TICKET_PAGE_SIZE_MAX -> {
          InvalidTicketInputException("common.validation.invalidPaging", listOf(TICKET_PAGE_SIZE_MAX))
        }

        filter.unassigned && filter.assigneeId != null -> {
          InvalidTicketInputException("ticket.validation.assigneeUnassignedConflict")
        }

        (filter.search?.length ?: 0) > TICKET_SEARCH_MAX -> {
          InvalidTicketInputException("common.validation.maxLength", listOf("search", TICKET_SEARCH_MAX))
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    val result = tickets.list(workspaceId, filter, page, size)
    return result.copy(items = enrich(result.items))
  }

  @Transactional(readOnly = true)
  fun get(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): Ticket {
    access.require(workspaceId, actorId, Role.VIEWER)
    val ticket = tickets.find(workspaceId, id) ?: throw TicketNotFoundException()
    return enrich(listOf(ticket)).single()
  }

  @Transactional(readOnly = true)
  fun messages(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): List<TicketMessage> {
    access.require(workspaceId, actorId, Role.VIEWER)
    if (tickets.find(workspaceId, id) == null) throw TicketNotFoundException()
    return enrichMessages(tickets.messages(workspaceId, id))
  }

  /** Throws unless the caller may write tickets: not found for an outsider, forbidden for a lower role. */
  @Transactional(readOnly = true)
  fun requireWriter(
    actorId: UUID,
    workspaceId: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SUPPORT)
  }

  fun create(
    actorId: UUID,
    workspaceId: UUID,
    input: TicketInput,
  ): Ticket {
    access.require(workspaceId, actorId, Role.SUPPORT)
    val fields = validate(input)
    references.requireActiveCustomer(workspaceId, fields.customerId)
    references.requireContact(workspaceId, fields)
    references.requireAssigneeMember(workspaceId, fields.assigneeId)
    val created = tickets.insert(workspaceId, fields)
    audit.record(workspaceId, actorId, AuditEntityType.TICKET, created.id, AuditAction.CREATED)
    return enrich(listOf(created)).single()
  }

  fun update(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    input: TicketInput,
  ): Ticket {
    access.require(workspaceId, actorId, Role.SUPPORT)
    val fields = validate(input)
    val current = tickets.findForUpdate(workspaceId, id) ?: throw TicketNotFoundException()
    // Unchanged references are not re-checked, so tickets on archived customers or departed assignees stay editable.
    if (fields.customerId != current.customerId) references.requireActiveCustomer(workspaceId, fields.customerId)
    if (fields.contactId != current.contactId || fields.customerId != current.customerId) {
      references.requireContact(workspaceId, fields)
    }
    if (fields.assigneeId != current.assigneeId) references.requireAssigneeMember(workspaceId, fields.assigneeId)
    val updated = tickets.update(workspaceId, id, fields) ?: throw TicketNotFoundException()
    val changed =
      changedFields(
        Triple("subject", current.subject, fields.subject),
        Triple("description", current.description, fields.description),
        Triple("customerId", current.customerId, fields.customerId),
        Triple("contactId", current.contactId, fields.contactId),
        Triple("assigneeId", current.assigneeId, fields.assigneeId),
        Triple("priority", current.priority, fields.priority),
      )
    audit.recordUpdate(workspaceId, actorId, AuditEntityType.TICKET, id, changed)
    return enrich(listOf(updated)).single()
  }

  /** Moves a ticket to any status. A move to the status it already has changes nothing. */
  fun changeStatus(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    status: TicketStatus?,
  ): Ticket {
    access.require(workspaceId, actorId, Role.SUPPORT)
    val target = status ?: throw InvalidTicketInputException("common.validation.required", listOf("status"))
    val current = tickets.findForUpdate(workspaceId, id) ?: throw TicketNotFoundException()
    if (current.status == target) return enrich(listOf(current)).single()
    val moved =
      checkNotNull(tickets.changeStatus(workspaceId, id, target, clock.instant())) { "locked ticket vanished" }
    audit.record(workspaceId, actorId, AuditEntityType.TICKET, id, AuditAction.STATUS_CHANGED, listOf("status"))
    return enrich(listOf(moved)).single()
  }

  fun addMessage(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    body: String?,
  ): TicketMessage {
    val view = access.require(workspaceId, actorId, Role.SUPPORT)
    val text = validMessage(body)
    // The row lock serializes this with archive and status changes, so a closed ticket never gains a message.
    val ticket = tickets.findForUpdate(workspaceId, id) ?: throw TicketNotFoundException()
    if (ticket.status == TicketStatus.CLOSED) throw TicketClosedException()
    // An API key is not a user, so its messages have no author; the audit entry names the key.
    val authorId = actorId.takeUnless { view.viaApiKey }
    val message = tickets.addMessage(workspaceId, id, authorId, text, clock.instant())
    audit.record(workspaceId, actorId, AuditEntityType.TICKET, id, AuditAction.TICKET_MESSAGE_ADDED)
    return enrichMessages(listOf(message)).single()
  }

  fun archive(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SUPPORT)
    // Archiving twice is a success but changes nothing, so only the first call is recorded.
    val wasActive = tickets.find(workspaceId, id) != null
    if (!tickets.archive(workspaceId, id)) throw TicketNotFoundException()
    if (wasActive) audit.record(workspaceId, actorId, AuditEntityType.TICKET, id, AuditAction.ARCHIVED)
  }

  private fun enrich(items: List<Ticket>): List<Ticket> {
    val ids = items.mapNotNull { it.assigneeId }.toSet()
    val emails = if (ids.isEmpty()) emptyMap() else users.emailsOf(ids)
    return items.map { ticket -> ticket.copy(assigneeEmail = ticket.assigneeId?.let(emails::get)) }
  }

  private fun enrichMessages(items: List<TicketMessage>): List<TicketMessage> {
    val ids = items.mapNotNull { it.authorId }.toSet()
    val emails = if (ids.isEmpty()) emptyMap() else users.emailsOf(ids)
    return items.map { message -> message.copy(authorEmail = message.authorId?.let(emails::get)) }
  }
}

private fun validate(input: TicketInput): TicketFields {
  val subject = input.subject?.trim().orEmpty()
  val description = input.description?.trim()?.takeIf { it.isNotEmpty() }
  val customerId = input.customerId
  val problem =
    when {
      subject.isEmpty() -> {
        InvalidTicketInputException("common.validation.required", listOf("subject"))
      }

      subject.length > TICKET_SUBJECT_MAX -> {
        InvalidTicketInputException("common.validation.maxLength", listOf("subject", TICKET_SUBJECT_MAX))
      }

      (description?.length ?: 0) > TICKET_DESCRIPTION_MAX -> {
        InvalidTicketInputException("common.validation.maxLength", listOf("description", TICKET_DESCRIPTION_MAX))
      }

      customerId == null -> {
        InvalidTicketInputException("common.validation.required", listOf("customerId"))
      }

      else -> {
        null
      }
    }
  if (problem != null) throw problem
  return TicketFields(
    subject,
    description,
    checkNotNull(customerId),
    input.contactId,
    input.assigneeId,
    input.priority ?: TicketPriority.MEDIUM,
  )
}

private fun validMessage(body: String?): String {
  val text = body?.trim().orEmpty()
  val problem =
    when {
      text.isEmpty() -> {
        InvalidTicketInputException("common.validation.required", listOf("body"))
      }

      text.length > TICKET_MESSAGE_MAX -> {
        InvalidTicketInputException("common.validation.maxLength", listOf("body", TICKET_MESSAGE_MAX))
      }

      else -> {
        null
      }
    }
  if (problem != null) throw problem
  return text
}

/** Raw, unvalidated input. Validation runs after authorization so outsiders learn nothing. */
data class TicketInput(
  val subject: String?,
  val description: String?,
  val customerId: UUID?,
  val contactId: UUID?,
  val assigneeId: UUID?,
  val priority: TicketPriority?,
)
