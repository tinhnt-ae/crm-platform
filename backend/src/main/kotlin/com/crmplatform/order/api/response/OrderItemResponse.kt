package com.crmplatform.order.api.response

import java.math.BigDecimal
import java.util.UUID

data class OrderItemResponse(
  val id: UUID,
  val productName: String,
  val quantity: Int,
  val unitPrice: BigDecimal,
  val lineTotal: BigDecimal,
)
