package com.crmplatform.order.api.response

data class OrderPageResponse(
  val items: List<OrderResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
  val counts: OrderStatusCounts,
)
