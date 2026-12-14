package com.crmplatform.auth.api

import com.crmplatform.common.api.ApiErrorFactory
import org.springframework.http.HttpStatus
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

/** An unreadable body (malformed JSON, an unknown enum value) is a validation error in the project shape. */
@RestControllerAdvice
class RequestBodyExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(HttpMessageNotReadableException::class)
  fun unreadable() = errors.build(HttpStatus.BAD_REQUEST, "validation_failed", "common.validation.malformedBody")
}
