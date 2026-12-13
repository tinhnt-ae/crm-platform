package com.crmplatform.auth.api

import com.crmplatform.auth.domain.EmailAlreadyRegisteredException
import com.crmplatform.auth.domain.InvalidCredentialsException
import com.crmplatform.auth.domain.InvalidTokenException
import com.crmplatform.auth.domain.TooManyAttemptsException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.MethodArgumentNotValidException
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

data class ErrorResponse(
  val error: String,
  val message: String,
)

@RestControllerAdvice
class ApiExceptionHandler {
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

  private fun error(
    status: HttpStatus,
    code: String,
    message: String,
  ) = ResponseEntity.status(status).body(ErrorResponse(code, message))
}
