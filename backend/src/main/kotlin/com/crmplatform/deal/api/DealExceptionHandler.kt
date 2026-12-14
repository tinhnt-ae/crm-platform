package com.crmplatform.deal.api

import com.crmplatform.auth.api.ErrorResponse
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
class DealExceptionHandler {
  @ExceptionHandler(DealNotFoundException::class)
  fun notFound() = error(HttpStatus.NOT_FOUND, "not_found", "Deal not found")

  @ExceptionHandler(DealCustomerNotFoundException::class)
  fun customerNotFound() = error(HttpStatus.NOT_FOUND, "customer_not_found", "Customer not found")

  @ExceptionHandler(DealContactNotFoundException::class)
  fun contactNotFound() = error(HttpStatus.NOT_FOUND, "contact_not_found", "Contact not found for this customer")

  @ExceptionHandler(DealLeadNotFoundException::class)
  fun leadNotFound() = error(HttpStatus.NOT_FOUND, "lead_not_found", "Lead not found")

  @ExceptionHandler(DealOwnerNotFoundException::class)
  fun ownerNotFound() = error(HttpStatus.NOT_FOUND, "owner_not_found", "Owner is not a member of the workspace")

  @ExceptionHandler(DealCustomerArchivedException::class)
  fun customerArchived() = error(HttpStatus.CONFLICT, "customer_archived", "Customer is archived")

  @ExceptionHandler(InvalidDealInputException::class)
  fun invalidInput(ex: InvalidDealInputException): ResponseEntity<ErrorResponse> =
    error(HttpStatus.BAD_REQUEST, "validation_failed", ex.message ?: "invalid input")

  private fun error(
    status: HttpStatus,
    code: String,
    message: String,
  ) = ResponseEntity.status(status).body(ErrorResponse(code, message))
}
