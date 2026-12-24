package com.crmplatform.idempotency.domain

import com.crmplatform.common.domain.MessageKeyException

/** The key was already used in this workspace for another operation or other data. */
class IdempotencyKeyReusedException : RuntimeException()

class InvalidIdempotencyKeyException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
