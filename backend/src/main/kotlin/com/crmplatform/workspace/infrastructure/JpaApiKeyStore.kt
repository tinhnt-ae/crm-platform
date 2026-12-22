package com.crmplatform.workspace.infrastructure

import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.workspace.domain.ApiKey
import com.crmplatform.workspace.domain.ApiKeyDirectory
import com.crmplatform.workspace.domain.ApiKeyService
import com.crmplatform.workspace.domain.ApiKeyStore
import com.crmplatform.workspace.domain.NewApiKey
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Component
class JpaApiKeyStore(
  private val keys: ApiKeyRepository,
) : ApiKeyStore,
  ApiKeyDirectory {
  @Transactional
  override fun insert(key: NewApiKey): ApiKey {
    val row =
      ApiKeyEntity(
        UUID.randomUUID(),
        key.workspaceId,
        key.name,
        key.role,
        key.prefix,
        key.secretHash,
        key.createdBy,
        key.createdAt,
      )
    return keys.saveAndFlush(row).toDomain()
  }

  @Transactional(readOnly = true)
  override fun list(workspaceId: UUID): List<ApiKey> {
    val rows = keys.findByWorkspaceIdOrderByCreatedAtDescIdDesc(workspaceId)
    return rows.map { it.toDomain() }
  }

  @Transactional
  override fun revoke(
    workspaceId: UUID,
    id: UUID,
    at: Instant,
  ): Boolean {
    val row = keys.findByWorkspaceIdAndId(workspaceId, id) ?: return false
    if (row.revokedAt == null) {
      row.revokedAt = at
      keys.saveAndFlush(row)
    }
    return true
  }

  @Transactional(readOnly = true)
  override fun findActiveByHash(hash: ByteArray): Pair<ApiKey, ByteArray>? =
    keys.findBySecretHashAndRevokedAtIsNull(hash)?.let { it.toDomain() to it.secretHash }

  @Transactional
  override fun touch(
    id: UUID,
    at: Instant,
  ) {
    keys.findById(id).ifPresent { it.lastUsedAt = at }
  }

  @Transactional(readOnly = true)
  override fun namesOf(ids: Collection<UUID>): Map<UUID, String> {
    if (ids.isEmpty()) return emptyMap()
    return keys.findByIdIn(ids).associate { it.id to it.name }
  }

  private fun ApiKeyEntity.toDomain() = ApiKey(id, workspaceId, name, role, prefix, createdAt, lastUsedAt, revokedAt)
}

@Configuration
class ApiKeyBeans {
  @Bean
  fun apiKeyService(
    store: ApiKeyStore,
    access: WorkspaceAccess,
    audit: AuditTrail,
  ) = ApiKeyService(store, access, audit, DB_CLOCK)
}
