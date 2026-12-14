package com.crmplatform.order.api.response

import java.math.BigDecimal

data class OrderSummaryResponse(
  val awaitingPayment: BigDecimal,
  val revenueThisMonth: BigDecimal,
  val fulfilledThisMonth: Long,
)
