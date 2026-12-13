package com.crmplatform.customer.infrastructure

import com.crmplatform.customer.domain.CustomerStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface CustomerRepository : JpaRepository<CustomerEntity, UUID> {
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
