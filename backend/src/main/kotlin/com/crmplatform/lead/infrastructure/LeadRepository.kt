package com.crmplatform.lead.infrastructure

import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Lock
import java.util.UUID

interface LeadRepository :
  JpaRepository<LeadEntity, UUID>,
  JpaSpecificationExecutor<LeadEntity> {
  /** Id and display name only, so the name lookup does not load whole rows. */
  fun findNamesByWorkspaceIdAndIdIn(
    workspaceId: UUID,
    ids: Collection<UUID>,
  ): List<LeadNameRow>

  @Lock(LockModeType.PESSIMISTIC_WRITE)
  fun findForUpdateByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): LeadEntity?

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): LeadEntity?
}

interface LeadNameRow {
  val id: UUID
  val name: String
}
