package com.crmplatform.lead.infrastructure

import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import java.util.UUID

interface LeadRepository :
  JpaRepository<LeadEntity, UUID>,
  JpaSpecificationExecutor<LeadEntity> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select l from LeadEntity l where l.workspaceId = :workspaceId and l.id = :id")
  fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): LeadEntity?

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): LeadEntity?
}
