package com.crmplatform.order.api.response

import com.crmplatform.order.domain.OrderStatus
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

data class OrderResponse(
  val id: UUID,
  val workspaceId: UUID,
  val number: Int,
  val customerId: UUID,
  val customerName: String?,
  val dealId: UUID?,
  val externalRef: String?,
  val status: OrderStatus,
  val notes: String?,
  val itemCount: Int,
  val total: BigDecimal,
  val items: List<OrderItemResponse>,
  val paidAt: Instant?,
  val fulfilledAt: Instant?,
  val createdAt: Instant,
  val updatedAt: Instant,
)
