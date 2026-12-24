package com.crmplatform.order.infrastructure

import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.order.domain.OrderStatus
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "orders")
class OrderEntity(
  @Id
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(nullable = false, updatable = false)
  var number: Int,
  @Column(name = "customer_id", nullable = false)
  var customerId: UUID,
  @Column(name = "deal_id", updatable = false)
  var dealId: UUID?,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var status: OrderStatus,
  @Column(length = 2000)
  var notes: String?,
  @Column(nullable = false, precision = 18, scale = 2)
  var total: BigDecimal,
  @Column(name = "external_ref", length = 200, updatable = false)
  var externalRef: String? = null,
  @Column(name = "paid_at")
  var paidAt: Instant? = null,
  @Column(name = "fulfilled_at")
  var fulfilledAt: Instant? = null,
  @Column(name = "archived_at")
  var archivedAt: Instant? = null,
  @Column(name = "created_at", nullable = false, updatable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
  @Column(name = "updated_at", nullable = false)
  var updatedAt: Instant = Instant.now(DB_CLOCK),
)

@Entity
@Table(name = "order_items")
class OrderItemEntity(
  @Id
  @Column(updatable = false)
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(name = "order_id", nullable = false, updatable = false)
  var orderId: UUID,
  @Column(nullable = false, updatable = false)
  var position: Int,
  @Column(name = "product_name", nullable = false, length = 200, updatable = false)
  var productName: String,
  @Column(nullable = false, updatable = false)
  var quantity: Int,
  @Column(name = "unit_price", nullable = false, precision = 12, scale = 2, updatable = false)
  var unitPrice: BigDecimal,
  @Column(name = "line_total", nullable = false, precision = 16, scale = 2, updatable = false)
  var lineTotal: BigDecimal,
)

/** Takes order numbers. The row is created by a trigger when a workspace is created. */
@Entity
@Table(name = "order_counters")
class OrderCounterEntity(
  @Id
  @Column(name = "workspace_id", updatable = false)
  var workspaceId: UUID,
  @Column(name = "next_number", nullable = false)
  var nextNumber: Int,
)
