package com.crmplatform.customer.api

import com.crmplatform.auth.api.ErrorResponse
import com.crmplatform.customer.domain.CustomerLimitReachedException
import com.crmplatform.customer.domain.CustomerNotFoundException
import com.crmplatform.customer.domain.InvalidCustomerInputException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class CustomerExceptionHandler {
  @ExceptionHandler(CustomerNotFoundException::class)
  fun notFound() = error(HttpStatus.NOT_FOUND, "not_found", "Customer not found")

  @ExceptionHandler(CustomerLimitReachedException::class)
  fun limitReached(): ResponseEntity<ErrorResponse> {
    val message = "This workspace has reached its customer limit"
    return error(HttpStatus.CONFLICT, "customer_limit_reached", message)
  }

  @ExceptionHandler(InvalidCustomerInputException::class)
  fun invalidInput(ex: InvalidCustomerInputException): ResponseEntity<ErrorResponse> {
    val message = ex.message ?: "invalid input"
    return error(HttpStatus.BAD_REQUEST, "validation_failed", message)
  }

  private fun error(
    status: HttpStatus,
    code: String,
    message: String,
  ) = ResponseEntity.status(status).body(ErrorResponse(code, message))
}
