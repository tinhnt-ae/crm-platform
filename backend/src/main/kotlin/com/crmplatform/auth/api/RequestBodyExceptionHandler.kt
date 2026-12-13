package com.crmplatform.auth.api

import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.http.converter.HttpMessageNotReadableException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

/** An unreadable body (malformed JSON, an unknown enum value) is a validation error in the project shape. */
@RestControllerAdvice
class RequestBodyExceptionHandler {
  @ExceptionHandler(HttpMessageNotReadableException::class)
  fun unreadable(): ResponseEntity<ErrorResponse> =
    ResponseEntity
      .status(HttpStatus.BAD_REQUEST)
      .body(ErrorResponse("validation_failed", "Request body is missing or malformed"))
}
