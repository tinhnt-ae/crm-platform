package com.crmplatform.customer.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.audit.domain.changedFields
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.WorkspaceAccess
import com.crmplatform.workspace.domain.WorkspaceNotFoundException
import com.crmplatform.workspace.domain.WorkspaceStore
import com.crmplatform.workspace.domain.WorkspaceView
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

const val CUSTOMER_NAME_MAX = 200
const val CUSTOMER_EMAIL_MAX = 254
const val CUSTOMER_PHONE_MAX = 50
const val CUSTOMER_COMPANY_MAX = 200
const val CUSTOMER_NOTES_MAX = 5000
const val PAGE_SIZE_MAX = 100
private val EMAIL_SHAPE = Regex("^[^@\\s]+@[^@\\s]+$")

const val CUSTOMER_QUERY_MAX = 100

/**
 * Customer rules. Everyone in a workspace may read; Owner, Admin, Sales and Support may write (Sales and
 * Support are peers, so the minimum is [Role.SALES]); Viewer may not. Writes take the workspace lock first so
 * the active-customer count cannot be raced past [activeLimit].
 */
@Transactional
class CustomerService(
  private val workspaces: WorkspaceStore,
  private val customers: CustomerStore,
  private val access: WorkspaceAccess,
  private val audit: AuditTrail,
  private val activeLimit: Int,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
    status: CustomerStatus,
    page: Int,
    size: Int,
    query: String? = null,
  ): CustomerPage {
    access.require(workspaceId, actorId, Role.VIEWER)
    if (page < 0 || size < 1 || size > PAGE_SIZE_MAX) {
      throw InvalidCustomerInputException("common.validation.invalidPaging", listOf(PAGE_SIZE_MAX))
    }
    val text = query?.trim()?.takeIf { it.isNotEmpty() }
    if ((text?.length ?: 0) > CUSTOMER_QUERY_MAX) {
      throw InvalidCustomerInputException("common.validation.maxLength", listOf("q", CUSTOMER_QUERY_MAX))
    }
    return customers.list(workspaceId, status, text, page, size)
  }

  @Transactional(readOnly = true)
  fun get(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): Customer {
    access.require(workspaceId, actorId, Role.VIEWER)
    return customers.find(workspaceId, id) ?: throw CustomerNotFoundException()
  }

  /** Throws unless the caller may write customers: not found for an outsider, forbidden for a lower role. */
  @Transactional(readOnly = true)
  fun requireWriter(
    actorId: UUID,
    workspaceId: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SALES)
  }

  fun create(
    actorId: UUID,
    workspaceId: UUID,
    input: CustomerInput,
  ): Customer {
    lockedAccess(workspaceId, actorId)
    val fields = validate(input)
    if (customers.countActive(workspaceId) >= activeLimit) throw CustomerLimitReachedException()
    val created = customers.insert(workspaceId, fields)
    audit.record(workspaceId, actorId, AuditEntityType.CUSTOMER, created.id, AuditAction.CREATED)
    return created
  }

  fun update(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    input: CustomerInput,
  ): Customer {
    access.require(workspaceId, actorId, Role.SALES)
    val fields = validate(input)
    val current = customers.find(workspaceId, id) ?: throw CustomerNotFoundException()
    val updated = customers.update(workspaceId, id, fields) ?: throw CustomerNotFoundException()
    val changed =
      changedFields(
        Triple("name", current.name, fields.name),
        Triple("email", current.email, fields.email),
        Triple("phone", current.phone, fields.phone),
        Triple("company", current.company, fields.company),
        Triple("notes", current.notes, fields.notes),
      )
    audit.recordUpdate(workspaceId, actorId, AuditEntityType.CUSTOMER, id, changed)
    return updated
  }

  fun archive(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ) {
    access.require(workspaceId, actorId, Role.SALES)
    // Archiving twice is a success but changes nothing, so only the first call is recorded.
    val wasActive = customers.find(workspaceId, id)?.status == CustomerStatus.ACTIVE
    if (!customers.archive(workspaceId, id)) throw CustomerNotFoundException()
    if (wasActive) audit.record(workspaceId, actorId, AuditEntityType.CUSTOMER, id, AuditAction.ARCHIVED)
  }

  private fun lockedAccess(
    workspaceId: UUID,
    actorId: UUID,
  ): WorkspaceView {
    if (!workspaces.lock(workspaceId)) throw WorkspaceNotFoundException()
    return access.require(workspaceId, actorId, Role.SALES)
  }

  private fun validate(input: CustomerInput): CustomerFields {
    val name = input.name?.trim().orEmpty()
    val email = optional("email", input.email, CUSTOMER_EMAIL_MAX)?.lowercase()
    val fields =
      CustomerFields(
        name,
        email,
        optional("phone", input.phone, CUSTOMER_PHONE_MAX),
        optional("company", input.company, CUSTOMER_COMPANY_MAX),
        optional("notes", input.notes, CUSTOMER_NOTES_MAX),
      )
    val problem =
      when {
        name.isEmpty() -> {
          InvalidCustomerInputException("customer.validation.nameRequired")
        }

        name.length > CUSTOMER_NAME_MAX -> {
          InvalidCustomerInputException("customer.validation.nameMax", listOf(CUSTOMER_NAME_MAX))
        }

        email != null && !EMAIL_SHAPE.matches(email) -> {
          InvalidCustomerInputException("customer.validation.emailInvalid")
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    return fields
  }

  private fun optional(
    field: String,
    value: String?,
    max: Int,
  ): String? {
    val text = value?.trim()?.takeIf { it.isNotEmpty() } ?: return null
    if (text.length > max) throw InvalidCustomerInputException("common.validation.maxLength", listOf(field, max))
    return text
  }
}

/** Raw, unvalidated input. Validation runs after authorization so outsiders learn nothing. */
data class CustomerInput(
  val name: String?,
  val email: String?,
  val phone: String?,
  val company: String?,
  val notes: String?,
)
