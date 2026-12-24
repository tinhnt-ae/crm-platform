package com.crmplatform.idempotency.infrastructure

import org.springframework.data.jpa.repository.JpaRepository
import java.util.UUID

interface IdempotencyKeyRepository : JpaRepository<IdempotencyKeyEntity, UUID> {
  fun findByWorkspaceIdAndKey(
    workspaceId: UUID,
    key: String,
  ): IdempotencyKeyEntity?
}
