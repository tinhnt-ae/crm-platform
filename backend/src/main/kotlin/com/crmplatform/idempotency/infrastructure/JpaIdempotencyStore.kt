package com.crmplatform.idempotency.infrastructure

import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.idempotency.domain.IdempotencyService
import com.crmplatform.idempotency.domain.IdempotencyStore
import com.crmplatform.idempotency.domain.RequestHasher
import com.crmplatform.idempotency.domain.UsedKey
import com.crmplatform.workspace.domain.WorkspaceStore
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Component
class JpaIdempotencyStore(
  private val keys: IdempotencyKeyRepository,
) : IdempotencyStore {
  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    key: String,
  ): UsedKey? = keys.findByWorkspaceIdAndKey(workspaceId, key)?.let { UsedKey(it.requestHash, it.entityId) }

  @Transactional
  override fun insert(
    workspaceId: UUID,
    key: String,
    used: UsedKey,
  ) {
    val now = Instant.now(DB_CLOCK)
    keys.saveAndFlush(
      IdempotencyKeyEntity(UUID.randomUUID(), workspaceId, key, used.requestHash, used.entityId, now),
    )
  }
}

@Configuration
class IdempotencyBeans {
  @Bean
  fun idempotencyService(
    workspaces: WorkspaceStore,
    keys: IdempotencyStore,
    hasher: RequestHasher,
  ) = IdempotencyService(workspaces, keys, hasher)
}
