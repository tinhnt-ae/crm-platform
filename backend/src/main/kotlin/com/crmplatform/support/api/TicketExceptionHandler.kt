package com.crmplatform.support.api

import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.support.domain.InvalidTicketInputException
import com.crmplatform.support.domain.TicketAssigneeNotFoundException
import com.crmplatform.support.domain.TicketClosedException
import com.crmplatform.support.domain.TicketContactNotFoundException
import com.crmplatform.support.domain.TicketCustomerArchivedException
import com.crmplatform.support.domain.TicketCustomerNotFoundException
import com.crmplatform.support.domain.TicketNotFoundException
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class TicketExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(TicketNotFoundException::class)
  fun notFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "ticket.notFound")

  @ExceptionHandler(TicketCustomerNotFoundException::class)
  fun customerNotFound() = errors.build(HttpStatus.NOT_FOUND, "customer_not_found", "customer.notFound")

  @ExceptionHandler(TicketContactNotFoundException::class)
  fun contactNotFound() = errors.build(HttpStatus.NOT_FOUND, "contact_not_found", "contact.notFoundForCustomer")

  @ExceptionHandler(TicketAssigneeNotFoundException::class)
  fun assigneeNotFound() = errors.build(HttpStatus.NOT_FOUND, "assignee_not_found", "ticket.assigneeNotFound")

  @ExceptionHandler(TicketCustomerArchivedException::class)
  fun customerArchived() = errors.build(HttpStatus.CONFLICT, "customer_archived", "ticket.customerArchived")

  @ExceptionHandler(TicketClosedException::class)
  fun closed() = errors.build(HttpStatus.CONFLICT, "ticket_closed", "ticket.closed")

  @ExceptionHandler(InvalidTicketInputException::class)
  fun invalidInput(ex: InvalidTicketInputException) = errors.validation(ex)
}
