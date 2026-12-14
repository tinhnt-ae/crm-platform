package com.crmplatform.lead.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.audit.domain.changedFields
import com.crmplatform.contact.domain.ContactInput
import com.crmplatform.contact.domain.ContactService
import com.crmplatform.customer.domain.CustomerInput
import com.crmplatform.customer.domain.CustomerService
import com.crmplatform.workspace.domain.MemberStore
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

const val LEAD_NAME_MAX = 200
const val LEAD_EMAIL_MAX = 254
const val LEAD_PHONE_MAX = 50
const val LEAD_COMPANY_MAX = 200
const val LEAD_NOTES_MAX = 5000
const val LEAD_SEARCH_MAX = 100
const val LEAD_PAGE_SIZE_MAX = 100
private val EMAIL_SHAPE = Regex("^[^@\\s]+@[^@\\s]+$")

/**
 * Lead rules. Everyone in a workspace may read; Owner, Admin, Sales and Support may write; Viewer may not.
 * A lead's owner is optional and must be a member of the same workspace when it is set. Leads have no plan limit.
 * Archived leads are invisible everywhere. A converted lead is read-only; CONVERTED is reached only by [convert].
 */
@Transactional
class LeadService(
  private val leads: LeadStore,
  private val members: MemberStore,
  private val users: UserDirectory,
  private val access: WorkspaceAccess,
  private val customers: CustomerService,
  private val contacts: ContactService,
  private val audit: AuditTrail,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
    filter: LeadFilter,
    page: Int,
    size: Int,
  ): LeadPage {
    access.require(workspaceId, actorId, Role.VIEWER)
    checkListInput(filter, page, size)
    val result = leads.list(workspaceId, filter, page, size)
    return result.copy(items = withOwnerEmails(result.items))
  }

  @Transactional(readOnly = true)
  fun get(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): Lead {
    access.require(workspaceId, actorId, Role.VIEWER)
    val lead = leads.find(workspaceId, id) ?: throw LeadNotFoundException()
    return withOwnerEmails(listOf(lead)).single()
  }

  fun create(
    actorId: UUID,
    workspaceId: UUID,
    input: LeadInput,
  ): Lead {
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    requireOwnerMember(workspaceId, fields.ownerId)
    val created = leads.insert(workspaceId, fields)
    audit.record(workspaceId, actorId, AuditEntityType.LEAD, created.id, AuditAction.CREATED)
    return withOwnerEmails(listOf(created)).single()
  }

  fun update(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    input: LeadInput,
  ): Lead {
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    val current = leads.findForUpdate(workspaceId, id)?.also(::requireEditable) ?: throw LeadNotFoundException()
    // Keeping the current owner is not re-checked, so a lead whose owner left stays editable.
    if (fields.ownerId != current.ownerId) requireOwnerMember(workspaceId, fields.ownerId)
    val updated = leads.update(workspaceId, id, fields) ?: throw LeadNotFoundException()
    val changed =
      changedFields(
        Triple("name", current.name, fields.name),
        Triple("email", current.email, fields.email),
        Triple("phone", current.phone, fields.phone),
        Triple("company", current.company, fields.company),
        Triple("source", current.source, fields.source),
        Triple("status", current.status, fields.status),
        Triple("ownerId", current.ownerId, fields.ownerId),
        Triple("notes", current.notes, fields.notes),
      )
    audit.recordUpdate(workspaceId, actorId, AuditEntityType.LEAD, id, changed)
    return withOwnerEmails(listOf(updated)).single()
  }

  /**
   * Turns an open lead into a contact, of [customerId] when given or of a new customer built from the lead
   * (named after its company, else the lead). Customer and contact creation reuse their services, so the
   * customer plan limit, the archived-customer rule and validation apply; any failure rolls everything back.
   */
  fun convert(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    customerId: UUID?,
  ): Lead {
    access.require(workspaceId, actorId, Role.SALES)
    val lead = leads.findForUpdate(workspaceId, id)?.also(::requireConvertible) ?: throw LeadNotFoundException()
    val targetId = customerId ?: customers.create(actorId, workspaceId, lead.toCustomerInput()).id
    val contact = contacts.create(actorId, workspaceId, lead.toContactInput(targetId))
    val converted = leads.markConverted(workspaceId, id, targetId, contact.id) ?: throw LeadNotFoundException()
    audit.record(workspaceId, actorId, AuditEntityType.LEAD, id, AuditAction.CONVERTED)
    return withOwnerEmails(listOf(converted)).single()
  }

  fun archive(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SALES)
    // Archiving twice is a success but changes nothing, so only the first call is recorded.
    val wasActive = leads.find(workspaceId, id) != null
    if (!leads.archive(workspaceId, id)) throw LeadNotFoundException()
    if (wasActive) audit.record(workspaceId, actorId, AuditEntityType.LEAD, id, AuditAction.ARCHIVED)
  }

  private fun checkListInput(
    filter: LeadFilter,
    page: Int,
    size: Int,
  ) {
    val problem =
      when {
        page < 0 || size < 1 || size > LEAD_PAGE_SIZE_MAX -> {
          InvalidLeadInputException("common.validation.invalidPaging", listOf(LEAD_PAGE_SIZE_MAX))
        }

        filter.unassigned && filter.ownerId != null -> {
          InvalidLeadInputException("common.validation.ownerUnassignedConflict")
        }

        (filter.search?.length ?: 0) > LEAD_SEARCH_MAX -> {
          InvalidLeadInputException("common.validation.maxLength", listOf("search", LEAD_SEARCH_MAX))
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
  }

  private fun requireOwnerMember(
    workspaceId: UUID,
    ownerId: UUID?,
  ) {
    if (ownerId != null && members.find(workspaceId, ownerId) == null) throw LeadOwnerNotFoundException()
  }

  private fun withOwnerEmails(items: List<Lead>): List<Lead> {
    val ids = items.mapNotNull { it.ownerId }.toSet()
    if (ids.isEmpty()) return items
    val emails = users.emailsOf(ids)
    return items.map { it.copy(ownerEmail = it.ownerId?.let(emails::get)) }
  }

  private fun validate(input: LeadInput): LeadFields {
    val name = input.name?.trim().orEmpty()
    val email = optional("email", input.email, LEAD_EMAIL_MAX)?.lowercase()
    val problem =
      when {
        name.isEmpty() -> {
          InvalidLeadInputException("common.validation.required", listOf("name"))
        }

        name.length > LEAD_NAME_MAX -> {
          InvalidLeadInputException("common.validation.maxLength", listOf("name", LEAD_NAME_MAX))
        }

        email != null && !EMAIL_SHAPE.matches(email) -> {
          InvalidLeadInputException("common.validation.emailInvalid")
        }

        input.source == null -> {
          InvalidLeadInputException("common.validation.required", listOf("source"))
        }

        input.status == LeadStatus.CONVERTED -> {
          InvalidLeadInputException("lead.validation.statusConverted")
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    return LeadFields(
      name,
      email,
      optional("phone", input.phone, LEAD_PHONE_MAX),
      optional("company", input.company, LEAD_COMPANY_MAX),
      input.source!!,
      input.status ?: LeadStatus.NEW,
      input.ownerId,
      optional("notes", input.notes, LEAD_NOTES_MAX),
    )
  }

  private fun optional(
    field: String,
    value: String?,
    max: Int,
  ): String? {
    val text = value?.trim()?.takeIf { it.isNotEmpty() } ?: return null
    if (text.length > max) throw InvalidLeadInputException("common.validation.maxLength", listOf(field, max))
    return text
  }
}

private fun requireEditable(lead: Lead) {
  if (lead.status == LeadStatus.CONVERTED) throw LeadConvertedException()
}

private fun requireConvertible(lead: Lead) {
  when (lead.status) {
    LeadStatus.CONVERTED -> throw LeadAlreadyConvertedException()
    LeadStatus.LOST -> throw LeadLostException()
    else -> Unit
  }
}

private fun Lead.toCustomerInput() = CustomerInput(company ?: name, email, phone, company, notes)

private fun Lead.toContactInput(customerId: UUID) = ContactInput(customerId, name, email, phone, null, notes)

/** Raw, unvalidated input. Validation runs after authorization so outsiders learn nothing. */
data class LeadInput(
  val name: String?,
  val email: String?,
  val phone: String?,
  val company: String?,
  val source: LeadSource?,
  val status: LeadStatus?,
  val ownerId: UUID?,
  val notes: String?,
)
