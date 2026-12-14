package com.crmplatform.activity.infrastructure

import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Query
import java.util.UUID

interface ActivityRepository :
  JpaRepository<ActivityEntity, UUID>,
  JpaSpecificationExecutor<ActivityEntity> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  @Query("select a from ActivityEntity a where a.workspaceId = :workspaceId and a.id = :id")
  fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): ActivityEntity?

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): ActivityEntity?
}
