package com.crmplatform.customer.infrastructure

import com.crmplatform.customer.domain.CustomerStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import java.util.UUID

interface CustomerRepository :
  JpaRepository<CustomerEntity, UUID>,
  JpaSpecificationExecutor<CustomerEntity> {
  /** Id and display name only, so the name lookup does not load whole rows. */
  fun findNamesByWorkspaceIdAndIdIn(
    workspaceId: UUID,
    ids: Collection<UUID>,
  ): List<CustomerNameRow>

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): CustomerEntity?

  fun countByWorkspaceIdAndStatus(
    workspaceId: UUID,
    status: CustomerStatus,
  ): Long

  fun findByWorkspaceIdAndStatus(
    workspaceId: UUID,
    status: CustomerStatus,
    pageable: Pageable,
  ): Page<CustomerEntity>
}

interface CustomerNameRow {
  val id: UUID
  val name: String
}
