package com.crmplatform.workspace.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.Duration
import java.time.Instant
import java.util.UUID

/** `lastUsedAt` is written at most this often per key, so authenticated reads do not each cost a write. */
private val TOUCH_INTERVAL: Duration = Duration.ofMinutes(1)

/**
 * Integration keys: Owner and Admin create, list and revoke them. A key acts in its own workspace with the role
 * chosen at creation (Sales, Support or Viewer). See docs/decisions/0011-integration-api-keys.md.
 */
@Transactional
class ApiKeyService(
  private val store: ApiKeyStore,
  private val access: WorkspaceAccess,
  private val audit: AuditTrail,
  private val clock: Clock,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
  ): List<ApiKey> {
    requireManager(workspaceId, actorId)
    return store.list(workspaceId)
  }

  fun create(
    actorId: UUID,
    workspaceId: UUID,
    name: String?,
    role: Role?,
  ): IssuedApiKey {
    requireManager(workspaceId, actorId)
    val cleanName = validName(name)
    val grant = validRole(role)
    val secret = ApiKeySecrets.generate()
    val key =
      store.insert(
        NewApiKey(
          workspaceId,
          cleanName,
          grant,
          ApiKeySecrets.prefixOf(secret),
          ApiKeySecrets.hash(secret),
          actorId,
          clock.instant(),
        ),
      )
    audit.record(workspaceId, actorId, AuditEntityType.API_KEY, key.id, AuditAction.API_KEY_CREATED, listOf("role"))
    return IssuedApiKey(key, secret)
  }

  /** Idempotent: revoking a revoked key succeeds and records nothing. */
  fun revoke(
    actorId: UUID,
    workspaceId: UUID,
    keyId: UUID,
  ) {
    requireManager(workspaceId, actorId)
    val current = store.list(workspaceId).firstOrNull { it.id == keyId } ?: throw ApiKeyNotFoundException()
    if (current.revokedAt != null) return
    if (!store.revoke(workspaceId, keyId, clock.instant())) throw ApiKeyNotFoundException()
    audit.record(workspaceId, actorId, AuditEntityType.API_KEY, keyId, AuditAction.API_KEY_REVOKED)
  }

  /**
   * The active key for [secret], or null for an unknown, malformed or revoked one. The stored hash is compared in
   * constant time. Updates `lastUsedAt` at most once per [TOUCH_INTERVAL].
   */
  fun authenticate(secret: String): ApiKey? {
    val hash = ApiKeySecrets.hash(secret)
    val found = if (ApiKeySecrets.looksValid(secret)) store.findActiveByHash(hash) else null
    val key = found?.takeIf { (_, stored) -> ApiKeySecrets.matches(stored, hash) }?.first
    val now = clock.instant()
    if (key != null && key.lastUsedAt.isStale(now)) store.touch(key.id, now)
    return key
  }

  private fun validName(name: String?): String {
    val clean = name?.trim().orEmpty()
    val problem =
      when {
        clean.isEmpty() -> {
          InvalidApiKeyInputException("common.validation.required", listOf("name"))
        }

        clean.length > API_KEY_NAME_MAX -> {
          InvalidApiKeyInputException("common.validation.maxLength", listOf("name", API_KEY_NAME_MAX))
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    return clean
  }

  private fun validRole(role: Role?): Role =
    role?.takeIf { it in API_KEY_ROLES } ?: throw InvalidApiKeyInputException("apiKey.validation.roleInvalid")

  private fun Instant?.isStale(now: Instant) = this == null || this.isBefore(now.minus(TOUCH_INTERVAL))

  /** Only a user who is Owner or Admin. A key never manages keys: the filter refuses it, and its role is too low. */
  private fun requireManager(
    workspaceId: UUID,
    actorId: UUID,
  ) {
    val view = access.require(workspaceId, actorId, Role.ADMIN)
    if (view.viaApiKey) throw InsufficientRoleException()
  }
}
