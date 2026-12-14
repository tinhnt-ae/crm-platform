package com.crmplatform.activity.infrastructure

import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Lock
import java.util.UUID

interface ActivityRepository :
  JpaRepository<ActivityEntity, UUID>,
  JpaSpecificationExecutor<ActivityEntity> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  fun findForUpdateByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): ActivityEntity?

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): ActivityEntity?
}
