package com.crmplatform.audit.api

import com.crmplatform.audit.domain.InvalidAuditInputException
import com.crmplatform.common.api.ApiErrorFactory
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class AuditExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(InvalidAuditInputException::class)
  fun invalidInput(ex: InvalidAuditInputException) = errors.validation(ex)
}
