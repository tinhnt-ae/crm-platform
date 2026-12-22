package com.crmplatform.workspace.domain

import com.crmplatform.common.domain.MessageKeyException
import java.security.MessageDigest
import java.security.SecureRandom
import java.time.Instant
import java.util.Base64
import java.util.UUID

const val API_KEY_NAME_MAX = 100

/** The roles a key may hold. Never Owner or Admin, so a leaked key cannot manage members, keys or the workspace. */
val API_KEY_ROLES = listOf(Role.SALES, Role.SUPPORT, Role.VIEWER)

/** An integration key as stored: never the secret, only its visible prefix. */
data class ApiKey(
  val id: UUID,
  val workspaceId: UUID,
  val name: String,
  val role: Role,
  val prefix: String,
  val createdAt: Instant,
  val lastUsedAt: Instant?,
  val revokedAt: Instant?,
)

/** A key just created, with the full secret. The secret exists only in this value; it is never stored. */
data class IssuedApiKey(
  val key: ApiKey,
  val secret: String,
)

/** Fields for a new key row. */
data class NewApiKey(
  val workspaceId: UUID,
  val name: String,
  val role: Role,
  val prefix: String,
  val secretHash: ByteArray,
  val createdBy: UUID,
  val createdAt: Instant,
)

/** Secret generation and hashing. `crm_` + 32 random bytes in unpadded base64url (43 characters). */
object ApiKeySecrets {
  private const val SCHEME = "crm_"
  private const val SECRET_BYTES = 32
  private const val VISIBLE_CHARS = 8
  private const val MAX_SECRET_LENGTH = 128
  private val random = SecureRandom()

  fun generate(): String {
    val bytes = ByteArray(SECRET_BYTES).also(random::nextBytes)
    return SCHEME + Base64.getUrlEncoder().withoutPadding().encodeToString(bytes)
  }

  /** The part of a secret that may be shown again later, e.g. `crm_AbCd1234`. */
  fun prefixOf(secret: String): String = secret.take(SCHEME.length + VISIBLE_CHARS)

  fun hash(secret: String): ByteArray = MessageDigest.getInstance("SHA-256").digest(secret.toByteArray())

  /** Cheap shape check before any hashing or database lookup. */
  fun looksValid(secret: String): Boolean = secret.startsWith(SCHEME) && secret.length <= MAX_SECRET_LENGTH

  fun matches(
    expected: ByteArray,
    actual: ByteArray,
  ): Boolean = MessageDigest.isEqual(expected, actual)
}

/** Persistence port for integration keys. */
interface ApiKeyStore {
  fun insert(key: NewApiKey): ApiKey

  /** Newest first, revoked ones included. */
  fun list(workspaceId: UUID): List<ApiKey>

  /** Sets `revokedAt` if not set yet. Returns false when the key is not in the workspace. */
  fun revoke(
    workspaceId: UUID,
    id: UUID,
    at: Instant,
  ): Boolean

  /** The active (not revoked) key with that secret hash, with the stored hash for a constant-time check. */
  fun findActiveByHash(hash: ByteArray): Pair<ApiKey, ByteArray>?

  fun touch(
    id: UUID,
    at: Instant,
  )
}

/** Key names by id, for showing a key as the actor of an audit entry. Revoked keys are included. */
interface ApiKeyDirectory {
  fun namesOf(ids: Collection<UUID>): Map<UUID, String>
}

/** No key in the workspace has that id. */
class ApiKeyNotFoundException : RuntimeException()

class InvalidApiKeyInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
