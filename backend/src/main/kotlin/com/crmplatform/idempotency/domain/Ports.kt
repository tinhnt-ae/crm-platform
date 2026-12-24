package com.crmplatform.idempotency.domain

import java.util.UUID

/** What a key was used for: the hash of the request and the record it created. */
class UsedKey(
  val requestHash: ByteArray,
  val entityId: UUID,
)

/** Persistence port for used keys. Callers hold the workspace lock. */
interface IdempotencyStore {
  fun find(
    workspaceId: UUID,
    key: String,
  ): UsedKey?

  fun insert(
    workspaceId: UUID,
    key: String,
    used: UsedKey,
  )
}

/** Hashes a request so that equal data gives an equal hash, whatever the field order or number formatting. */
interface RequestHasher {
  /** The SHA-256 hash (32 bytes) of the operation and its [payload]. */
  fun hash(
    operation: CreateOperation,
    payload: Any,
  ): ByteArray
}
