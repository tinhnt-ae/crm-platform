package com.crmplatform.idempotency.api

import com.crmplatform.idempotency.domain.IdempotencyService
import com.crmplatform.idempotency.domain.IdempotentCreate
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.stereotype.Component
import java.util.UUID

const val IDEMPOTENCY_KEY = "Idempotency-Key"
const val IDEMPOTENCY_REPLAYED = "Idempotency-Replayed"

const val IDEMPOTENCY_KEY_DOC =
  "Optional, 1 to 100 printable ASCII characters, ideally a UUID. Repeating the request with the same key returns " +
    "the first record, as it is now, instead of creating another. Keys belong to the workspace and do not expire."
const val IDEMPOTENCY_REPLAYED_DOC = "true when the key was already used and nothing was created; absent otherwise"
const val IDEMPOTENCY_REUSED_DOC = "idempotency_key_reused: the key was used for another operation or other data"

/** Answers a create with 201, through [IdempotencyService] when the client sent a key and directly when it did not. */
@Component
class IdempotentCreates(
  private val service: IdempotencyService,
) {
  fun <T, R : Any> respond(
    workspaceId: UUID,
    key: String?,
    request: IdempotentCreate<T>,
    toResponse: (T) -> R,
  ): ResponseEntity<R> {
    val response = ResponseEntity.status(HttpStatus.CREATED)
    if (key == null) return response.body(toResponse(request.create()))
    val outcome = service.run(workspaceId, key, request)
    if (outcome.replayed) response.header(IDEMPOTENCY_REPLAYED, "true")
    return response.body(toResponse(outcome.value))
  }
}
