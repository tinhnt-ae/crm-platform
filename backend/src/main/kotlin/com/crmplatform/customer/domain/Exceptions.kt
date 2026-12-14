package com.crmplatform.customer.domain

import com.crmplatform.common.domain.MessageKeyException

/** No customer with that id in the workspace. A customer of another workspace counts as absent. */
class CustomerNotFoundException : RuntimeException()

/** The workspace already holds its maximum of active customers. */
class CustomerLimitReachedException : RuntimeException()

class InvalidCustomerInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
