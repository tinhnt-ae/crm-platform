package com.crmplatform.contact.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.audit.domain.changedFields
import com.crmplatform.customer.domain.CustomerStatus
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.WorkspaceAccess
import com.crmplatform.workspace.domain.WorkspaceNotFoundException
import com.crmplatform.workspace.domain.WorkspaceStore
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

const val CONTACT_NAME_MAX = 200
const val CONTACT_EMAIL_MAX = 254
const val CONTACT_PHONE_MAX = 50
const val CONTACT_JOB_TITLE_MAX = 200
const val CONTACT_NOTES_MAX = 5000
const val CONTACT_PAGE_SIZE_MAX = 100
private val EMAIL_SHAPE = Regex("^[^@\\s]+@[^@\\s]+$")

/**
 * Contact rules. Everyone in a workspace may read; Owner, Admin, Sales and Support may write; Viewer may not.
 * A contact belongs to one customer of the same workspace. Attaching a contact (create, or re-assigning it) to
 * an archived customer is refused; archiving a customer leaves its contacts alone. Contacts have no plan limit.
 */
@Transactional
class ContactService(
  private val workspaces: WorkspaceStore,
  private val contacts: ContactStore,
  private val customers: CustomerStore,
  private val access: WorkspaceAccess,
  private val audit: AuditTrail,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
    status: ContactStatusFilter,
    customerId: UUID?,
    page: Int,
    size: Int,
  ): ContactPage {
    access.require(workspaceId, actorId, Role.VIEWER)
    if (page < 0 || size < 1 || size > CONTACT_PAGE_SIZE_MAX) {
      throw InvalidContactInputException("common.validation.invalidPaging", listOf(CONTACT_PAGE_SIZE_MAX))
    }
    return contacts.list(workspaceId, status, customerId, page, size)
  }

  @Transactional(readOnly = true)
  fun get(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): Contact {
    access.require(workspaceId, actorId, Role.VIEWER)
    return contacts.find(workspaceId, id) ?: throw ContactNotFoundException()
  }

  fun create(
    actorId: UUID,
    workspaceId: UUID,
    input: ContactInput,
  ): Contact {
    if (!workspaces.lock(workspaceId)) throw WorkspaceNotFoundException()
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    requireActiveCustomer(workspaceId, fields.customerId)
    val created = contacts.insert(workspaceId, fields)
    audit.record(workspaceId, actorId, AuditEntityType.CONTACT, created.id, AuditAction.CREATED)
    return created
  }

  fun update(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    input: ContactInput,
  ): Contact {
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    val current = contacts.find(workspaceId, id) ?: throw ContactNotFoundException()
    if (fields.customerId != current.customerId) requireActiveCustomer(workspaceId, fields.customerId)
    val updated = contacts.update(workspaceId, id, fields) ?: throw ContactNotFoundException()
    val changed =
      changedFields(
        Triple("customerId", current.customerId, fields.customerId),
        Triple("name", current.name, fields.name),
        Triple("email", current.email, fields.email),
        Triple("phone", current.phone, fields.phone),
        Triple("jobTitle", current.jobTitle, fields.jobTitle),
        Triple("notes", current.notes, fields.notes),
      )
    audit.recordUpdate(workspaceId, actorId, AuditEntityType.CONTACT, id, changed)
    return updated
  }

  fun archive(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SALES)
    // Archiving twice is a success but changes nothing, so only the first call is recorded.
    val wasActive = contacts.find(workspaceId, id)?.status == ContactStatus.ACTIVE
    if (!contacts.archive(workspaceId, id)) throw ContactNotFoundException()
    if (wasActive) audit.record(workspaceId, actorId, AuditEntityType.CONTACT, id, AuditAction.ARCHIVED)
  }

  private fun requireActiveCustomer(
    workspaceId: UUID,
    customerId: UUID,
  ) {
    val customer = customers.find(workspaceId, customerId) ?: throw ContactCustomerNotFoundException()
    if (customer.status == CustomerStatus.ARCHIVED) throw ContactCustomerArchivedException()
  }

  private fun validate(input: ContactInput): ContactFields {
    val name = input.name?.trim().orEmpty()
    val email = optional("email", input.email, CONTACT_EMAIL_MAX)?.lowercase()
    val problem =
      when {
        input.customerId == null -> {
          InvalidContactInputException("common.validation.required", listOf("customerId"))
        }

        name.isEmpty() -> {
          InvalidContactInputException("common.validation.required", listOf("name"))
        }

        name.length > CONTACT_NAME_MAX -> {
          InvalidContactInputException("common.validation.maxLength", listOf("name", CONTACT_NAME_MAX))
        }

        email != null && !EMAIL_SHAPE.matches(email) -> {
          InvalidContactInputException("common.validation.emailInvalid")
        }

        else -> {
          null
        }
      }
    val fields =
      ContactFields(
        input.customerId ?: UUID(0, 0),
        name,
        email,
        optional("phone", input.phone, CONTACT_PHONE_MAX),
        optional("jobTitle", input.jobTitle, CONTACT_JOB_TITLE_MAX),
        optional("notes", input.notes, CONTACT_NOTES_MAX),
      )
    if (problem != null) throw problem
    return fields
  }

  private fun optional(
    field: String,
    value: String?,
    max: Int,
  ): String? {
    val text = value?.trim()?.takeIf { it.isNotEmpty() } ?: return null
    if (text.length > max) throw InvalidContactInputException("common.validation.maxLength", listOf(field, max))
    return text
  }
}

/** Raw, unvalidated input. Validation runs after authorization so outsiders learn nothing. */
data class ContactInput(
  val customerId: UUID?,
  val name: String?,
  val email: String?,
  val phone: String?,
  val jobTitle: String?,
  val notes: String?,
)
