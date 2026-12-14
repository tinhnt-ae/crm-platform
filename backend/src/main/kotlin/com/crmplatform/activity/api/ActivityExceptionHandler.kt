package com.crmplatform.activity.api

import com.crmplatform.activity.domain.ActivityAssigneeNotFoundException
import com.crmplatform.activity.domain.ActivityContactNotFoundException
import com.crmplatform.activity.domain.ActivityCustomerNotFoundException
import com.crmplatform.activity.domain.ActivityDealNotFoundException
import com.crmplatform.activity.domain.ActivityLeadNotFoundException
import com.crmplatform.activity.domain.ActivityNotFoundException
import com.crmplatform.activity.domain.InvalidActivityInputException
import com.crmplatform.auth.api.ErrorResponse
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class ActivityExceptionHandler {
  @ExceptionHandler(ActivityNotFoundException::class)
  fun notFound() = error(HttpStatus.NOT_FOUND, "not_found", "Activity not found")

  @ExceptionHandler(ActivityCustomerNotFoundException::class)
  fun customerNotFound() = error(HttpStatus.NOT_FOUND, "customer_not_found", "Customer not found")

  @ExceptionHandler(ActivityContactNotFoundException::class)
  fun contactNotFound() = error(HttpStatus.NOT_FOUND, "contact_not_found", "Contact not found for this customer")

  @ExceptionHandler(ActivityLeadNotFoundException::class)
  fun leadNotFound() = error(HttpStatus.NOT_FOUND, "lead_not_found", "Lead not found")

  @ExceptionHandler(ActivityDealNotFoundException::class)
  fun dealNotFound() = error(HttpStatus.NOT_FOUND, "deal_not_found", "Deal not found")

  @ExceptionHandler(ActivityAssigneeNotFoundException::class)
  fun assigneeNotFound() = error(HttpStatus.NOT_FOUND, "assignee_not_found", "Assignee is not a workspace member")

  @ExceptionHandler(InvalidActivityInputException::class)
  fun invalidInput(ex: InvalidActivityInputException): ResponseEntity<ErrorResponse> =
    error(HttpStatus.BAD_REQUEST, "validation_failed", ex.message ?: "invalid input")

  private fun error(
    status: HttpStatus,
    code: String,
    message: String,
  ) = ResponseEntity.status(status).body(ErrorResponse(code, message))
}
