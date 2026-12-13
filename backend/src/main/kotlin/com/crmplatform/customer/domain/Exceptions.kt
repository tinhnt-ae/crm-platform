package com.crmplatform.customer.domain

/** No customer with that id in the workspace. A customer of another workspace counts as absent. */
class CustomerNotFoundException : RuntimeException("Customer not found")

/** The workspace already holds its maximum of active customers. */
class CustomerLimitReachedException : RuntimeException("Customer limit reached")

class InvalidCustomerInputException(
  message: String,
) : RuntimeException(message)
