package com.crmplatform.contact.api

import com.crmplatform.auth.api.ErrorResponse
import com.crmplatform.contact.domain.ContactCustomerArchivedException
import com.crmplatform.contact.domain.ContactCustomerNotFoundException
import com.crmplatform.contact.domain.ContactNotFoundException
import com.crmplatform.contact.domain.InvalidContactInputException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class ContactExceptionHandler {
  @ExceptionHandler(ContactNotFoundException::class)
  fun notFound() = error(HttpStatus.NOT_FOUND, "not_found", "Contact not found")

  @ExceptionHandler(ContactCustomerNotFoundException::class)
  fun customerNotFound() = error(HttpStatus.NOT_FOUND, "customer_not_found", "Customer not found")

  @ExceptionHandler(ContactCustomerArchivedException::class)
  fun customerArchived() = error(HttpStatus.CONFLICT, "customer_archived", "The customer is archived")

  @ExceptionHandler(InvalidContactInputException::class)
  fun invalidInput(ex: InvalidContactInputException): ResponseEntity<ErrorResponse> {
    val message = ex.message ?: "invalid input"
    return error(HttpStatus.BAD_REQUEST, "validation_failed", message)
  }

  private fun error(
    status: HttpStatus,
    code: String,
    message: String,
  ) = ResponseEntity.status(status).body(ErrorResponse(code, message))
}
