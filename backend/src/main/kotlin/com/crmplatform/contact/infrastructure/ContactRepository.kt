package com.crmplatform.contact.infrastructure

import com.crmplatform.contact.domain.ContactStatus
import org.springframework.data.domain.Page
import org.springframework.data.domain.Pageable
import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface ContactRepository : JpaRepository<ContactEntity, UUID> {
  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): ContactEntity?

  fun findByWorkspaceId(
    workspaceId: UUID,
    pageable: Pageable,
  ): Page<ContactEntity>

  fun findByWorkspaceIdAndStatus(
    workspaceId: UUID,
    status: ContactStatus,
    pageable: Pageable,
  ): Page<ContactEntity>

  fun findByWorkspaceIdAndCustomerId(
    workspaceId: UUID,
    customerId: UUID,
    pageable: Pageable,
  ): Page<ContactEntity>

  fun findByWorkspaceIdAndCustomerIdAndStatus(
    workspaceId: UUID,
    customerId: UUID,
    status: ContactStatus,
    pageable: Pageable,
  ): Page<ContactEntity>
}
