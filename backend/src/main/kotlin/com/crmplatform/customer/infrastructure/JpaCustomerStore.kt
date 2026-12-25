package com.crmplatform.customer.infrastructure

import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.customer.domain.Customer
import com.crmplatform.customer.domain.CustomerFields
import com.crmplatform.customer.domain.CustomerPage
import com.crmplatform.customer.domain.CustomerService
import com.crmplatform.customer.domain.CustomerStatus
import com.crmplatform.customer.domain.CustomerStatus.ACTIVE
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.workspace.domain.WorkspaceAccess
import com.crmplatform.workspace.domain.WorkspaceStore
import jakarta.persistence.criteria.Expression
import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

private val SEARCHED_FIELDS = listOf("name", "email", "phone", "company")

@Component
class JpaCustomerStore(
  private val customers: CustomerRepository,
) : CustomerStore {
  @Transactional
  override fun insert(
    workspaceId: UUID,
    fields: CustomerFields,
  ): Customer {
    val now = Instant.now(DB_CLOCK)
    val row =
      CustomerEntity(
        UUID.randomUUID(),
        workspaceId,
        fields.name,
        fields.email,
        fields.phone,
        fields.company,
        fields.notes,
        CustomerStatus.ACTIVE,
        now,
        now,
      )
    return customers.saveAndFlush(row).toDomain()
  }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    id: UUID,
  ): Customer? = customers.findByWorkspaceIdAndId(workspaceId, id)?.toDomain()

  @Transactional
  override fun update(
    workspaceId: UUID,
    id: UUID,
    fields: CustomerFields,
  ): Customer? {
    val row = customers.findByWorkspaceIdAndId(workspaceId, id) ?: return null
    row.name = fields.name
    row.email = fields.email
    row.phone = fields.phone
    row.company = fields.company
    row.notes = fields.notes
    row.updatedAt = Instant.now(DB_CLOCK)
    return customers.saveAndFlush(row).toDomain()
  }

  @Transactional
  override fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean {
    val row = customers.findByWorkspaceIdAndId(workspaceId, id) ?: return false
    if (row.status != CustomerStatus.ARCHIVED) {
      row.status = CustomerStatus.ARCHIVED
      row.updatedAt = Instant.now(DB_CLOCK)
      customers.saveAndFlush(row)
    }
    return true
  }

  @Transactional(readOnly = true)
  override fun countActive(workspaceId: UUID): Long = customers.countByWorkspaceIdAndStatus(workspaceId, ACTIVE)

  @Transactional(readOnly = true)
  override fun list(
    workspaceId: UUID,
    status: CustomerStatus,
    query: String?,
    page: Int,
    size: Int,
  ): CustomerPage {
    val paging = PageRequest.of(page, size, Sort.by("name", "id"))
    val result =
      if (query.isNullOrBlank()) {
        customers.findByWorkspaceIdAndStatus(workspaceId, status, paging)
      } else {
        customers.findAll(matching(workspaceId, status, query), paging)
      }
    return CustomerPage(result.content.map { it.toDomain() }, page, size, result.totalElements)
  }

  private fun matching(
    workspaceId: UUID,
    status: CustomerStatus,
    query: String,
  ): Specification<CustomerEntity> =
    Specification { root, _, cb ->
      // Accents go first: the database may not know the lower case of an accented letter.
      fun plain(text: Expression<String>) = cb.lower(cb.function("unaccent", String::class.java, text))
      // `locate` takes the text literally, so `%` and `_` need no escaping.
      val contains = SEARCHED_FIELDS.map { cb.gt(cb.locate(plain(root.get(it)), plain(cb.literal(query))), 0) }
      cb.and(
        cb.equal(root.get<UUID>("workspaceId"), workspaceId),
        cb.equal(root.get<CustomerStatus>("status"), status),
        cb.or(*contains.toTypedArray()),
      )
    }

  private fun CustomerEntity.toDomain(): Customer =
    Customer(id, workspaceId, name, email, phone, company, notes, status, createdAt, updatedAt)

  override fun names(
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String> {
    if (ids.isEmpty()) return emptyMap()
    return customers.findNamesByWorkspaceIdAndIdIn(workspaceId, ids).associate { it.id to it.name }
  }
}

@Configuration
class CustomerBeans {
  @Bean
  fun customerService(
    workspaces: WorkspaceStore,
    customers: CustomerStore,
    access: WorkspaceAccess,
    audit: AuditTrail,
    // Until billing (M3) supplies a plan per workspace, every workspace gets the Free limit.
    @Value("\${app.customers.active-limit:100}") activeLimit: Int,
  ) = CustomerService(workspaces, customers, access, audit, activeLimit)
}
