package com.crmplatform.order.domain

import com.crmplatform.common.domain.MessageKeyException

/** No active order with that id in the workspace. An order of another workspace counts as absent. */
class OrderNotFoundException : RuntimeException()

class OrderCustomerNotFoundException : RuntimeException()

class OrderCustomerArchivedException : RuntimeException()

class OrderDealNotFoundException : RuntimeException()

/** Only a deal that was won can produce an order. */
class OrderDealNotWonException : RuntimeException()

class OrderExistsForDealException : RuntimeException()

class OrderInvalidTransitionException : RuntimeException()

/** Header and items can only be replaced while the order is a DRAFT. */
class OrderNotEditableException : RuntimeException()

class OrderNotArchivableException : RuntimeException()

class InvalidOrderInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
