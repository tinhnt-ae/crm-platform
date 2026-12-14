package com.crmplatform.order.api

import com.crmplatform.common.api.ApiErrorFactory
import com.crmplatform.order.domain.InvalidOrderInputException
import com.crmplatform.order.domain.OrderCustomerArchivedException
import com.crmplatform.order.domain.OrderCustomerNotFoundException
import com.crmplatform.order.domain.OrderDealNotFoundException
import com.crmplatform.order.domain.OrderDealNotWonException
import com.crmplatform.order.domain.OrderExistsForDealException
import com.crmplatform.order.domain.OrderInvalidTransitionException
import com.crmplatform.order.domain.OrderNotArchivableException
import com.crmplatform.order.domain.OrderNotEditableException
import com.crmplatform.order.domain.OrderNotFoundException
import org.springframework.http.HttpStatus
import org.springframework.web.bind.annotation.ExceptionHandler
import org.springframework.web.bind.annotation.RestControllerAdvice

@RestControllerAdvice
class OrderExceptionHandler(
  private val errors: ApiErrorFactory,
) {
  @ExceptionHandler(OrderNotFoundException::class)
  fun notFound() = errors.build(HttpStatus.NOT_FOUND, "not_found", "order.notFound")

  @ExceptionHandler(OrderCustomerNotFoundException::class)
  fun customerNotFound() = errors.build(HttpStatus.NOT_FOUND, "customer_not_found", "customer.notFound")

  @ExceptionHandler(OrderDealNotFoundException::class)
  fun dealNotFound() = errors.build(HttpStatus.NOT_FOUND, "deal_not_found", "deal.notFound")

  @ExceptionHandler(OrderCustomerArchivedException::class)
  fun customerArchived() = errors.build(HttpStatus.CONFLICT, "customer_archived", "order.customerArchived")

  @ExceptionHandler(OrderDealNotWonException::class)
  fun dealNotWon() = errors.build(HttpStatus.CONFLICT, "deal_not_won", "order.dealNotWon")

  @ExceptionHandler(OrderExistsForDealException::class)
  fun existsForDeal() = errors.build(HttpStatus.CONFLICT, "order_exists_for_deal", "order.existsForDeal")

  @ExceptionHandler(OrderInvalidTransitionException::class)
  fun invalidTransition() = errors.build(HttpStatus.CONFLICT, "order_invalid_transition", "order.invalidTransition")

  @ExceptionHandler(OrderNotEditableException::class)
  fun notEditable() = errors.build(HttpStatus.CONFLICT, "order_not_editable", "order.notEditable")

  @ExceptionHandler(OrderNotArchivableException::class)
  fun notArchivable() = errors.build(HttpStatus.CONFLICT, "order_not_archivable", "order.notArchivable")

  @ExceptionHandler(InvalidOrderInputException::class)
  fun invalidInput(ex: InvalidOrderInputException) = errors.validation(ex)
}
