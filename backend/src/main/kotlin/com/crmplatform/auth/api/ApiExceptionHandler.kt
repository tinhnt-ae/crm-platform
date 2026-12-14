package com.crmplatform.auth.api

import com.crmplatform.auth.domain.EmailAlreadyRegisteredException
import com.crmplatform.auth.domain.InvalidCredentialsException
import com.crmplatform.auth.domain.InvalidTokenException
import com.crmplatform.auth.domain.TooManyAttemptsException
import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.common.api.response.ErrorResponse
import com.crmplatform.workspace.domain.InsufficientRoleException
import com.crmplatform.workspace.domain.InvalidWorkspaceNameException
import com.crmplatform.workspace.domain.WorkspaceNotFoundException
import org.slf4j.LoggerFactory
import org.springframework.dao.DataAccessException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException

@RestControllerAdvice
class ApiExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  private val log = LoggerFactory.getLogger(ApiExceptionHandler::class.java)

  @ExceptionHandler(InvalidCredentialsException::class)
  fun credentials() = errors.build(HttpStatus.UNAUTHORIZED, "invalid_credentials", "auth.invalidCredentials")

  @ExceptionHandler(InvalidTokenException::class)
  fun token() = errors.build(HttpStatus.UNAUTHORIZED, "invalid_token", "auth.invalidToken")

  @ExceptionHandler(EmailAlreadyRegisteredException::class)
  fun conflict() = errors.build(HttpStatus.CONFLICT, "email_taken", "auth.emailTaken")

  @ExceptionHandler(TooManyAttemptsException::class)
  fun throttled() = errors.build(HttpStatus.TOO_MANY_REQUESTS, "too_many_attempts", "auth.tooManyAttempts")

  @ExceptionHandler(MethodArgumentNotValidException::class)
  fun validation(ex: MethodArgumentNotValidException): ResponseEntity<ErrorResponse> {
    val fields = ex.bindingResult.fieldErrors.joinToString("; ") { "${it.field}: ${it.defaultMessage}" }
    // Field texts come from the Bean Validation annotations, not from messages.properties.
    return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(ErrorResponse("validation_failed", fields))
  }

  @ExceptionHandler(WorkspaceNotFoundException::class)
  fun workspaceNotFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "workspace.notFound")

  @ExceptionHandler(InsufficientRoleException::class)
  fun insufficientRole() = errors.build(HttpStatus.FORBIDDEN, "forbidden", "common.forbidden")

  @ExceptionHandler(InvalidWorkspaceNameException::class)
  fun invalidName(ex: InvalidWorkspaceNameException) = errors.validation(ex)

  @ExceptionHandler(MethodArgumentTypeMismatchException::class)
  fun malformedParameter() = errors.build(HttpStatus.BAD_REQUEST, "validation_failed", "common.validation.malformedId")

  /** Persistence failures: log the cause server-side, never return internals. */
  @ExceptionHandler(DataAccessException::class)
  fun persistence(ex: DataAccessException): ResponseEntity<ErrorResponse> {
    log.error("Persistence failure: {}", ex.javaClass.simpleName)
    return errors.build(HttpStatus.INTERNAL_SERVER_ERROR, "internal_error", "common.error.unexpected")
  }
}
