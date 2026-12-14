package com.crmplatform.contact.infrastructure

import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.contact.domain.Contact
import com.crmplatform.contact.domain.ContactFields
import com.crmplatform.contact.domain.ContactPage
import com.crmplatform.contact.domain.ContactService
import com.crmplatform.contact.domain.ContactStatus
import com.crmplatform.contact.domain.ContactStatusFilter
import com.crmplatform.contact.domain.ContactStore
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.workspace.domain.WorkspaceAccess
import com.crmplatform.workspace.domain.WorkspaceStore
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.Page
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Component
class JpaContactStore(
  private val contacts: ContactRepository,
) : ContactStore {
  @Transactional
  override fun insert(
    workspaceId: UUID,
    fields: ContactFields,
  ): Contact {
    val now = Instant.now(DB_CLOCK)
    val row =
      ContactEntity(
        UUID.randomUUID(),
        workspaceId,
        fields.customerId,
        fields.name,
        fields.email,
        fields.phone,
        fields.jobTitle,
        fields.notes,
        ContactStatus.ACTIVE,
        now,
        now,
      )
    return contacts.saveAndFlush(row).toDomain()
  }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    id: UUID,
  ): Contact? = contacts.findByWorkspaceIdAndId(workspaceId, id)?.toDomain()

  @Transactional
  override fun update(
    workspaceId: UUID,
    id: UUID,
    fields: ContactFields,
  ): Contact? {
    val row = contacts.findByWorkspaceIdAndId(workspaceId, id) ?: return null
    row.customerId = fields.customerId
    row.name = fields.name
    row.email = fields.email
    row.phone = fields.phone
    row.jobTitle = fields.jobTitle
    row.notes = fields.notes
    row.updatedAt = Instant.now(DB_CLOCK)
    return contacts.saveAndFlush(row).toDomain()
  }

  @Transactional
  override fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean {
    val row = contacts.findByWorkspaceIdAndId(workspaceId, id) ?: return false
    if (row.status != ContactStatus.ARCHIVED) {
      row.status = ContactStatus.ARCHIVED
      row.updatedAt = Instant.now(DB_CLOCK)
      contacts.saveAndFlush(row)
    }
    return true
  }

  @Transactional(readOnly = true)
  override fun list(
    workspaceId: UUID,
    status: ContactStatusFilter,
    customerId: UUID?,
    page: Int,
    size: Int,
  ): ContactPage {
    val paging = PageRequest.of(page, size, Sort.by("name", "id"))
    val state = if (status == ContactStatusFilter.ALL) null else ContactStatus.valueOf(status.name)
    val result: Page<ContactEntity> =
      when {
        customerId == null && state == null -> contacts.findByWorkspaceId(workspaceId, paging)
        customerId == null -> contacts.findByWorkspaceIdAndStatus(workspaceId, state!!, paging)
        state == null -> contacts.findByWorkspaceIdAndCustomerId(workspaceId, customerId, paging)
        else -> contacts.findByWorkspaceIdAndCustomerIdAndStatus(workspaceId, customerId, state, paging)
      }
    return ContactPage(result.content.map { it.toDomain() }, page, size, result.totalElements)
  }

  private fun ContactEntity.toDomain(): Contact =
    Contact(id, workspaceId, customerId, name, email, phone, jobTitle, notes, status, createdAt, updatedAt)

  override fun names(
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String> {
    if (ids.isEmpty()) return emptyMap()
    return contacts.findNamesByWorkspaceIdAndIdIn(workspaceId, ids).associate { it.id to it.name }
  }
}

@Configuration
class ContactBeans {
  @Bean
  fun contactService(
    workspaces: WorkspaceStore,
    contacts: ContactStore,
    customers: CustomerStore,
    access: WorkspaceAccess,
    audit: AuditTrail,
  ) = ContactService(workspaces, contacts, customers, access, audit)
}
