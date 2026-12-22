package com.crmplatform.workspace.api

import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.workspace.domain.ApiKeyNotFoundException
import com.crmplatform.workspace.domain.InvalidApiKeyInputException
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class ApiKeyExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(ApiKeyNotFoundException::class)
  fun keyNotFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "apiKey.notFound")

  @ExceptionHandler(InvalidApiKeyInputException::class)
  fun invalidInput(ex: InvalidApiKeyInputException) = errors.validation(ex)
}
