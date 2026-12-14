package com.crmplatform.order.api.request

import com.crmplatform.order.domain.OrderStatus

data class OrderStatusRequest(
  val status: OrderStatus? = null,
)
