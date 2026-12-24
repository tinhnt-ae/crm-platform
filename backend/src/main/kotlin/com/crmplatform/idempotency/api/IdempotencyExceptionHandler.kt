package com.crmplatform.idempotency.api

import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.idempotency.domain.IdempotencyKeyReusedException
import com.crmplatform.idempotency.domain.InvalidIdempotencyKeyException
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class IdempotencyExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(IdempotencyKeyReusedException::class)
  fun keyReused() = errors.build(HttpStatus.UNPROCESSABLE_CONTENT, "idempotency_key_reused", "idempotency.keyReused")

  @ExceptionHandler(InvalidIdempotencyKeyException::class)
  fun invalidKey(ex: InvalidIdempotencyKeyException) = errors.validation(ex)
}
