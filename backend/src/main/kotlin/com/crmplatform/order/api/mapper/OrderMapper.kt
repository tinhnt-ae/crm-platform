package com.crmplatform.order.api.mapper

import com.crmplatform.order.api.request.OrderRequest
import com.crmplatform.order.api.response.OrderItemResponse
import com.crmplatform.order.api.response.OrderPageResponse
import com.crmplatform.order.api.response.OrderResponse
import com.crmplatform.order.api.response.OrderStatusCounts
import com.crmplatform.order.api.response.OrderSummaryResponse
import com.crmplatform.order.domain.Order
import com.crmplatform.order.domain.OrderInput
import com.crmplatform.order.domain.OrderItem
import com.crmplatform.order.domain.OrderItemInput
import com.crmplatform.order.domain.OrderPage
import com.crmplatform.order.domain.OrderStatus
import com.crmplatform.order.domain.OrderSummary

fun OrderRequest.toInput() =
  OrderInput(
    customerId,
    dealId,
    notes,
    items?.map { OrderItemInput(it.productName, it.quantity, it.unitPrice) },
    externalRef,
  )

fun OrderItem.toResponse() = OrderItemResponse(id, productName, quantity, unitPrice, lineTotal)

fun Order.toResponse() =
  OrderResponse(
    id,
    workspaceId,
    number,
    customerId,
    customerName,
    dealId,
    externalRef,
    status,
    notes,
    items.size,
    total,
    items.map { it.toResponse() },
    paidAt,
    fulfilledAt,
    createdAt,
    updatedAt,
  )

fun OrderPage.toResponse(): OrderPageResponse {
  fun count(status: OrderStatus) = counts[status] ?: 0L
  val statusCounts =
    OrderStatusCounts(
      count(OrderStatus.DRAFT),
      count(OrderStatus.PAID),
      count(OrderStatus.FULFILLED),
      count(OrderStatus.CANCELLED),
      counts.values.sum(),
    )
  return OrderPageResponse(items.map { it.toResponse() }, page, size, total, statusCounts)
}

fun OrderSummary.toResponse() = OrderSummaryResponse(awaitingPayment, revenueThisMonth, fulfilledThisMonth)
