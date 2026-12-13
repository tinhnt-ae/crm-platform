package com.crmplatform.auth.api

import com.crmplatform.auth.domain.EmailAlreadyRegisteredException
import com.crmplatform.auth.domain.InvalidCredentialsException
import com.crmplatform.auth.domain.InvalidTokenException
import com.crmplatform.auth.domain.TooManyAttemptsException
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

data class ErrorResponse(
  val error: String,
  val message: String,
)

@RestControllerAdvice
class ApiExceptionHandler {
  private val log = LoggerFactory.getLogger(ApiExceptionHandler::class.java)

  @ExceptionHandler(InvalidCredentialsException::class)
  fun credentials() = error(HttpStatus.UNAUTHORIZED, "invalid_credentials", "Invalid email or password")

  @ExceptionHandler(InvalidTokenException::class)
  fun token() = error(HttpStatus.UNAUTHORIZED, "invalid_token", "Invalid or expired token")

  @ExceptionHandler(EmailAlreadyRegisteredException::class)
  fun conflict() = error(HttpStatus.CONFLICT, "email_taken", "Email already registered")

  @ExceptionHandler(TooManyAttemptsException::class)
  fun throttled() = error(HttpStatus.TOO_MANY_REQUESTS, "too_many_attempts", "Too many attempts, try again later")

  @ExceptionHandler(MethodArgumentNotValidException::class)
  fun validation(ex: MethodArgumentNotValidException): ResponseEntity<ErrorResponse> {
    val fields = ex.bindingResult.fieldErrors.joinToString("; ") { "${it.field}: ${it.defaultMessage}" }
    return error(HttpStatus.BAD_REQUEST, "validation_failed", fields)
  }

  @ExceptionHandler(WorkspaceNotFoundException::class)
  fun workspaceNotFound() = error(HttpStatus.NOT_FOUND, "not_found", "Workspace not found")

  @ExceptionHandler(InsufficientRoleException::class)
  fun insufficientRole() = error(HttpStatus.FORBIDDEN, "forbidden", "Your role does not allow this action")

  @ExceptionHandler(InvalidWorkspaceNameException::class)
  fun invalidName(ex: InvalidWorkspaceNameException): ResponseEntity<ErrorResponse> {
    val message = ex.message ?: "invalid name"
    return error(HttpStatus.BAD_REQUEST, "validation_failed", message)
  }

  @ExceptionHandler(MethodArgumentTypeMismatchException::class)
  fun malformedParameter() = error(HttpStatus.BAD_REQUEST, "validation_failed", "Malformed identifier")

  /** Persistence failures: log the cause server-side, never return internals. */
  @ExceptionHandler(DataAccessException::class)
  fun persistence(ex: DataAccessException): ResponseEntity<ErrorResponse> {
    log.error("Persistence failure: {}", ex.javaClass.simpleName)
    return error(HttpStatus.INTERNAL_SERVER_ERROR, "internal_error", "Unexpected error")
  }

  private fun error(
    status: HttpStatus,
    code: String,
    message: String,
  ) = ResponseEntity.status(status).body(ErrorResponse(code, message))
}
