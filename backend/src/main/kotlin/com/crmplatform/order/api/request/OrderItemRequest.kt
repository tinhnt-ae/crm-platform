package com.crmplatform.order.api.request

import java.math.BigDecimal

/** Rules (required name, quantity and unit price ranges) are enforced in the domain. A line total is never accepted. */
data class OrderItemRequest(
  val productName: String? = null,
  val quantity: Int? = null,
  val unitPrice: BigDecimal? = null,
)
