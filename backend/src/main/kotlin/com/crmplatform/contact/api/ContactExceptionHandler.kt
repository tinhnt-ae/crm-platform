package com.crmplatform.contact.api

import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.contact.domain.ContactCustomerArchivedException
import com.crmplatform.contact.domain.ContactCustomerNotFoundException
import com.crmplatform.contact.domain.ContactNotFoundException
import com.crmplatform.contact.domain.InvalidContactInputException
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class ContactExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(ContactNotFoundException::class)
  fun notFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "contact.notFound")

  @ExceptionHandler(ContactCustomerNotFoundException::class)
  fun customerNotFound() = errors.build(HttpStatus.NOT_FOUND, "customer_not_found", "customer.notFound")

  @ExceptionHandler(ContactCustomerArchivedException::class)
  fun customerArchived() = errors.build(HttpStatus.CONFLICT, "customer_archived", "contact.customerArchived")

  @ExceptionHandler(InvalidContactInputException::class)
  fun invalidInput(ex: InvalidContactInputException) = errors.validation(ex)
}
