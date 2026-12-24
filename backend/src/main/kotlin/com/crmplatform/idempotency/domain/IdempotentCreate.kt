package com.crmplatform.idempotency.domain

import java.util.UUID

/** The creates that accept a key. The names are part of the stored hashes, so never rename one. */
enum class CreateOperation { CUSTOMER, ORDER, ACTIVITY, TICKET, TICKET_MESSAGE }

/** One create, as [IdempotencyService] needs it. */
class IdempotentCreate<T>(
  val operation: CreateOperation,
  /** Everything that decides what is created, ids from the path included. */
  val payload: Any,
  /** Throws unless the caller may do this create. */
  val authorize: () -> Unit,
  val create: () -> T,
  val idOf: (T) -> UUID,
  /** Reads the record as the caller; throws like the read endpoint when it is gone. */
  val load: (UUID) -> T,
)

/** [replayed] is true when the record already existed and nothing was created. */
class CreateOutcome<T>(
  val value: T,
  val replayed: Boolean,
)
