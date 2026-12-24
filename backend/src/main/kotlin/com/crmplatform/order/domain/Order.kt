package com.crmplatform.order.domain

import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

enum class OrderStatus { DRAFT, PAID, FULFILLED, CANCELLED }

/** Allowed moves. FULFILLED and CANCELLED are final. */
val ORDER_TRANSITIONS: Map<OrderStatus, Set<OrderStatus>> =
  mapOf(
    OrderStatus.DRAFT to setOf(OrderStatus.PAID, OrderStatus.CANCELLED),
    OrderStatus.PAID to setOf(OrderStatus.FULFILLED, OrderStatus.CANCELLED),
    OrderStatus.FULFILLED to emptySet(),
    OrderStatus.CANCELLED to emptySet(),
  )

/** Throws [OrderInvalidTransitionException] unless an order may move from this status to [target]. */
fun OrderStatus.requireCanMoveTo(target: OrderStatus) {
  if (target !in ORDER_TRANSITIONS.getValue(this)) throw OrderInvalidTransitionException()
}

data class OrderItem(
  val id: UUID,
  val productName: String,
  val quantity: Int,
  val unitPrice: BigDecimal,
  val lineTotal: BigDecimal,
)

data class Order(
  val id: UUID,
  val workspaceId: UUID,
  val number: Int,
  val customerId: UUID,
  val dealId: UUID?,
  val status: OrderStatus,
  val notes: String?,
  val total: BigDecimal,
  val paidAt: Instant?,
  val fulfilledAt: Instant?,
  val createdAt: Instant,
  val updatedAt: Instant,
  val items: List<OrderItem> = emptyList(),
  /** Filled in by the store. */
  val customerName: String? = null,
  /** The client's own reference, set on create only. */
  val externalRef: String? = null,
)

/** A validated line. The line total is always derived here, never taken from a client. */
data class OrderItemFields(
  val productName: String,
  val quantity: Int,
  val unitPrice: BigDecimal,
) {
  val lineTotal: BigDecimal get() = unitPrice.multiply(BigDecimal(quantity)).setScale(2)
}

/** Validated, normalized order fields. The status is never part of them: only a status change moves an order. */
data class OrderFields(
  val customerId: UUID,
  val dealId: UUID?,
  val notes: String?,
  val items: List<OrderItemFields>,
  val externalRef: String? = null,
) {
  val total: BigDecimal get() = items.fold(BigDecimal.ZERO.setScale(2)) { sum, item -> sum + item.lineTotal }
}

/** [search] and [externalRef] are already trimmed; [externalRef] matches exactly. */
data class OrderFilter(
  val status: OrderStatus?,
  val customerId: UUID?,
  val search: String?,
  val externalRef: String? = null,
)

data class OrderPage(
  val items: List<Order>,
  val page: Int,
  val size: Int,
  val total: Long,
  /** Counts per status for the same filters, ignoring the status filter. */
  val counts: Map<OrderStatus, Long>,
)

/** Figures for the list header, all workspace-wide. Months are UTC calendar months. */
data class OrderSummary(
  val awaitingPayment: BigDecimal,
  val revenueThisMonth: BigDecimal,
  val fulfilledThisMonth: Long,
)

/** Raw, unvalidated input. Validation runs after authorization so outsiders learn nothing. */
data class OrderInput(
  val customerId: UUID?,
  val dealId: UUID?,
  val notes: String?,
  val items: List<OrderItemInput>?,
  val externalRef: String? = null,
)

data class OrderItemInput(
  val productName: String?,
  val quantity: Int?,
  val unitPrice: BigDecimal?,
)
