package com.crmplatform.activity.api

import com.crmplatform.activity.domain.ActivityAssigneeNotFoundException
import com.crmplatform.activity.domain.ActivityContactNotFoundException
import com.crmplatform.activity.domain.ActivityCustomerNotFoundException
import com.crmplatform.activity.domain.ActivityDealNotFoundException
import com.crmplatform.activity.domain.ActivityLeadNotFoundException
import com.crmplatform.activity.domain.ActivityNotFoundException
import com.crmplatform.activity.domain.InvalidActivityInputException
import com.crmplatform.common.api.ApiErrorFactory
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class ActivityExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(ActivityNotFoundException::class)
  fun notFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "activity.notFound")

  @ExceptionHandler(ActivityCustomerNotFoundException::class)
  fun customerNotFound() = errors.build(HttpStatus.NOT_FOUND, "customer_not_found", "customer.notFound")

  @ExceptionHandler(ActivityContactNotFoundException::class)
  fun contactNotFound() = errors.build(HttpStatus.NOT_FOUND, "contact_not_found", "contact.notFoundForCustomer")

  @ExceptionHandler(ActivityLeadNotFoundException::class)
  fun leadNotFound() = errors.build(HttpStatus.NOT_FOUND, "lead_not_found", "lead.notFound")

  @ExceptionHandler(ActivityDealNotFoundException::class)
  fun dealNotFound() = errors.build(HttpStatus.NOT_FOUND, "deal_not_found", "deal.notFound")

  @ExceptionHandler(ActivityAssigneeNotFoundException::class)
  fun assigneeNotFound() = errors.build(HttpStatus.NOT_FOUND, "assignee_not_found", "activity.assigneeNotFound")

  @ExceptionHandler(InvalidActivityInputException::class)
  fun invalidInput(ex: InvalidActivityInputException) = errors.validation(ex)
}
