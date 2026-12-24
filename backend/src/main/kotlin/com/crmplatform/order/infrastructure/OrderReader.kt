package com.crmplatform.order.infrastructure

import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.order.domain.Order
import com.crmplatform.order.domain.OrderFilter
import com.crmplatform.order.domain.OrderItem
import com.crmplatform.order.domain.OrderStatus
import org.springframework.data.jpa.domain.Specification
import org.springframework.stereotype.Component
import java.time.Instant
import java.util.UUID

/** Query building and row mapping shared by the order store's reads. */
@Component
class OrderReader(
  private val customerStore: CustomerStore,
  private val items: OrderItemRepository,
) {
  /** Workspace, not archived, plus every filter except the status. */
  fun scoped(
    workspaceId: UUID,
    filter: OrderFilter,
  ): Specification<OrderEntity> {
    var spec =
      Specification<OrderEntity> { root, _, cb ->
        cb.and(cb.equal(root.get<UUID>("workspaceId"), workspaceId), cb.isNull(root.get<Instant>("archivedAt")))
      }
    filter.customerId?.let { c -> spec = spec.and { root, _, cb -> cb.equal(root.get<UUID>("customerId"), c) } }
    filter.externalRef?.takeIf { it.isNotEmpty() }?.let { ref ->
      spec = spec.and { root, _, cb -> cb.equal(root.get<String>("externalRef"), ref) }
    }
    filter.search?.takeIf { it.isNotEmpty() }?.let { text ->
      // Only digits can match an order number, so `%` and `_` are literal by construction: they match nothing.
      spec =
        if (text.all { it.isDigit() }) {
          spec.and { root, _, cb ->
            val number = cb.function("str", String::class.java, root.get<Int>("number"))
            cb.like(number, "%$text%")
          }
        } else {
          spec.and { _, _, cb -> cb.disjunction() }
        }
    }
    return spec
  }

  fun hasStatus(s: OrderStatus) = Specification<OrderEntity> { r, _, cb -> cb.equal(r.get<Any>("status"), s) }

  /** Customer names come from the customer store and items from one query, both scoped to the workspace. */
  fun toDomain(rows: List<OrderEntity>): List<Order> {
    if (rows.isEmpty()) return emptyList()
    val workspaceId = rows.first().workspaceId
    val names = customerStore.names(workspaceId, rows.map { it.customerId }.toSet())
    val lines =
      items
        .findByWorkspaceIdAndOrderIdInOrderByPositionAsc(workspaceId, rows.map { it.id })
        .groupBy { it.orderId }
    return rows.map { row ->
      val rowItems =
        lines[row.id].orEmpty().map { OrderItem(it.id, it.productName, it.quantity, it.unitPrice, it.lineTotal) }
      Order(
        row.id,
        row.workspaceId,
        row.number,
        row.customerId,
        row.dealId,
        row.status,
        row.notes,
        row.total,
        row.paidAt,
        row.fulfilledAt,
        row.createdAt,
        row.updatedAt,
        rowItems,
        names[row.customerId],
        row.externalRef,
      )
    }
  }
}
