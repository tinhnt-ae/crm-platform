package com.crmplatform.lead.infrastructure

import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.contact.domain.ContactService
import com.crmplatform.customer.domain.CustomerService
import com.crmplatform.lead.domain.Lead
import com.crmplatform.lead.domain.LeadFields
import com.crmplatform.lead.domain.LeadFilter
import com.crmplatform.lead.domain.LeadPage
import com.crmplatform.lead.domain.LeadService
import com.crmplatform.lead.domain.LeadStatus
import com.crmplatform.lead.domain.LeadStore
import com.crmplatform.workspace.domain.MemberStore
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Suppress("TooManyFunctions") // one port method per lead operation plus the name lookup
@Component
class JpaLeadStore(
  private val leads: LeadRepository,
) : LeadStore {
  @Transactional
  override fun insert(
    workspaceId: UUID,
    fields: LeadFields,
  ): Lead {
    val now = Instant.now(DB_CLOCK)
    val row =
      LeadEntity(
        UUID.randomUUID(),
        workspaceId,
        fields.name,
        fields.email,
        fields.phone,
        fields.company,
        fields.source,
        fields.status,
        fields.ownerId,
        fields.notes,
        null,
        now,
        now,
      )
    return leads.saveAndFlush(row).toDomain()
  }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    id: UUID,
  ): Lead? = active(workspaceId, id)?.toDomain()

  @Transactional
  override fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Lead? = leads.findForUpdateByWorkspaceIdAndId(workspaceId, id)?.takeIf { it.archivedAt == null }?.toDomain()

  @Transactional
  override fun update(
    workspaceId: UUID,
    id: UUID,
    fields: LeadFields,
  ): Lead? {
    val row = active(workspaceId, id) ?: return null
    row.name = fields.name
    row.email = fields.email
    row.phone = fields.phone
    row.company = fields.company
    row.source = fields.source
    row.status = fields.status
    row.ownerId = fields.ownerId
    row.notes = fields.notes
    row.updatedAt = Instant.now(DB_CLOCK)
    return leads.saveAndFlush(row).toDomain()
  }

  @Transactional
  override fun markConverted(
    workspaceId: UUID,
    id: UUID,
    customerId: UUID,
    contactId: UUID,
  ): Lead? {
    val row = active(workspaceId, id) ?: return null
    val now = Instant.now(DB_CLOCK)
    row.status = LeadStatus.CONVERTED
    row.convertedAt = now
    row.convertedCustomerId = customerId
    row.convertedContactId = contactId
    row.updatedAt = now
    return leads.saveAndFlush(row).toDomain()
  }

  @Transactional
  override fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean {
    val row = leads.findByWorkspaceIdAndId(workspaceId, id) ?: return false
    if (row.archivedAt == null) {
      val now = Instant.now(DB_CLOCK)
      row.archivedAt = now
      row.updatedAt = now
      leads.saveAndFlush(row)
    }
    return true
  }

  @Transactional(readOnly = true)
  override fun list(
    workspaceId: UUID,
    filter: LeadFilter,
    page: Int,
    size: Int,
  ): LeadPage {
    val base = scoped(workspaceId, filter)
    val paging = PageRequest.of(page, size, Sort.by("name", "id"))
    val withStatus = if (filter.status == null) base else base.and(hasStatus(filter.status))
    val result = leads.findAll(withStatus, paging)
    val counts = LeadStatus.entries.associateWith { leads.count(base.and(hasStatus(it))) }
    return LeadPage(result.content.map { it.toDomain() }, page, size, result.totalElements, counts)
  }

  private fun active(
    workspaceId: UUID,
    id: UUID,
  ): LeadEntity? = leads.findByWorkspaceIdAndId(workspaceId, id)?.takeIf { it.archivedAt == null }

  /** Workspace, not archived, plus the source, owner and search filters (never the status filter). */
  private fun scoped(
    workspaceId: UUID,
    filter: LeadFilter,
  ): Specification<LeadEntity> {
    var spec =
      Specification<LeadEntity> { root, _, cb ->
        cb.and(cb.equal(root.get<UUID>("workspaceId"), workspaceId), cb.isNull(root.get<Instant>("archivedAt")))
      }
    filter.source?.let { source -> spec = spec.and { root, _, cb -> cb.equal(root.get<Any>("source"), source) } }
    filter.ownerId?.let { owner -> spec = spec.and { root, _, cb -> cb.equal(root.get<UUID>("ownerId"), owner) } }
    if (filter.unassigned) spec = spec.and { root, _, cb -> cb.isNull(root.get<UUID>("ownerId")) }
    filter.search?.takeIf { it.isNotEmpty() }?.let { text ->
      val pattern =
        "%" +
          text
            .lowercase()
            .replace("\\", "\\\\")
            .replace("%", "\\%")
            .replace("_", "\\_") + "%"
      spec =
        spec.and { root, _, cb ->
          cb.or(
            *listOf("name", "company", "email", "phone")
              .map { cb.like(cb.lower(root.get<String>(it)), pattern, '\\') }
              .toTypedArray(),
          )
        }
    }
    return spec
  }

  private fun hasStatus(status: LeadStatus): Specification<LeadEntity> =
    Specification { root, _, cb -> cb.equal(root.get<Any>("status"), status) }

  private fun LeadEntity.toDomain(): Lead =
    Lead(
      id,
      workspaceId,
      name,
      email,
      phone,
      company,
      source,
      status,
      ownerId,
      null,
      notes,
      createdAt,
      updatedAt,
      convertedAt,
      convertedCustomerId,
      convertedContactId,
    )

  override fun names(
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String> {
    if (ids.isEmpty()) return emptyMap()
    return leads.findNamesByWorkspaceIdAndIdIn(workspaceId, ids).associate { it.id to it.name }
  }
}

@Configuration
class LeadBeans {
  @Bean
  fun leadService(
    leads: LeadStore,
    members: MemberStore,
    users: UserDirectory,
    access: WorkspaceAccess,
    customers: CustomerService,
    contacts: ContactService,
    audit: AuditTrail,
  ) = LeadService(leads, members, users, access, customers, contacts, audit)
}
