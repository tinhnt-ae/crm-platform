package com.crmplatform.idempotency.domain

import com.crmplatform.workspace.domain.WorkspaceNotFoundException
import com.crmplatform.workspace.domain.WorkspaceStore
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

const val IDEMPOTENCY_KEY_MAX = 100
private val PRINTABLE_ASCII = ' '..'~'

/**
 * Runs a create at most once per key and workspace. The key is stored in the transaction of the create, so a failed
 * create leaves the key free. The workspace lock makes requests with a key run one at a time, so of two equal ones
 * the second waits and then finds the key.
 */
@Transactional
class IdempotencyService(
  private val workspaces: WorkspaceStore,
  private val keys: IdempotencyStore,
  private val hasher: RequestHasher,
) {
  /**
   * @throws InvalidIdempotencyKeyException for a malformed key, only after the caller is authorized
   * @throws IdempotencyKeyReusedException when the key belongs to another request
   */
  fun <T> run(
    workspaceId: UUID,
    key: String,
    request: IdempotentCreate<T>,
  ): CreateOutcome<T> {
    request.authorize()
    requireValidKey(key)
    if (!workspaces.lock(workspaceId)) throw WorkspaceNotFoundException()
    val hash = hasher.hash(request.operation, request.payload)
    val used = keys.find(workspaceId, key)
    if (used != null) {
      if (!used.requestHash.contentEquals(hash)) throw IdempotencyKeyReusedException()
      return CreateOutcome(request.load(used.entityId), replayed = true)
    }
    val created = request.create()
    keys.insert(workspaceId, key, UsedKey(hash, request.idOf(created)))
    return CreateOutcome(created, replayed = false)
  }
}

private fun requireValidKey(key: String) {
  if (key.length !in 1..IDEMPOTENCY_KEY_MAX || key.any { it !in PRINTABLE_ASCII }) {
    throw InvalidIdempotencyKeyException("idempotency.validation.keyInvalid", listOf(IDEMPOTENCY_KEY_MAX))
  }
}
