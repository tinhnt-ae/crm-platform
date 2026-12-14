package com.crmplatform.customer.api

import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.customer.domain.CustomerLimitReachedException
import com.crmplatform.customer.domain.CustomerNotFoundException
import com.crmplatform.customer.domain.InvalidCustomerInputException
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class CustomerExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(CustomerNotFoundException::class)
  fun notFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "customer.notFound")

  @ExceptionHandler(CustomerLimitReachedException::class)
  fun limitReached() = errors.build(HttpStatus.CONFLICT, "customer_limit_reached", "customer.limitReached")

  @ExceptionHandler(InvalidCustomerInputException::class)
  fun invalidInput(ex: InvalidCustomerInputException) = errors.validation(ex)
}
