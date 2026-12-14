package com.crmplatform.deal.api

import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.deal.domain.DealContactNotFoundException
import com.crmplatform.deal.domain.DealCustomerArchivedException
import com.crmplatform.deal.domain.DealCustomerNotFoundException
import com.crmplatform.deal.domain.DealLeadNotFoundException
import com.crmplatform.deal.domain.DealNotFoundException
import com.crmplatform.deal.domain.DealOwnerNotFoundException
import com.crmplatform.deal.domain.InvalidDealInputException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class DealExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(DealNotFoundException::class)
  fun notFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "deal.notFound")

  @ExceptionHandler(DealCustomerNotFoundException::class)
  fun customerNotFound() = errors.build(HttpStatus.NOT_FOUND, "customer_not_found", "customer.notFound")

  @ExceptionHandler(DealContactNotFoundException::class)
  fun contactNotFound() = errors.build(HttpStatus.NOT_FOUND, "contact_not_found", "contact.notFoundForCustomer")

  @ExceptionHandler(DealLeadNotFoundException::class)
  fun leadNotFound() = errors.build(HttpStatus.NOT_FOUND, "lead_not_found", "lead.notFound")

  @ExceptionHandler(DealOwnerNotFoundException::class)
  fun ownerNotFound() = errors.build(HttpStatus.NOT_FOUND, "owner_not_found", "common.ownerNotFound")

  @ExceptionHandler(DealCustomerArchivedException::class)
  fun customerArchived() = errors.build(HttpStatus.CONFLICT, "customer_archived", "deal.customerArchived")

  @ExceptionHandler(InvalidDealInputException::class)
  fun invalidInput(ex: InvalidDealInputException) = errors.validation(ex)
}
