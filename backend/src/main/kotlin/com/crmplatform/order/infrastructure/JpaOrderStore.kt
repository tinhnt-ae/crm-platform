package com.crmplatform.order.infrastructure

import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.deal.domain.DealStore
import com.crmplatform.order.domain.Order
import com.crmplatform.order.domain.OrderFields
import com.crmplatform.order.domain.OrderFilter
import com.crmplatform.order.domain.OrderPage
import com.crmplatform.order.domain.OrderReferences
import com.crmplatform.order.domain.OrderService
import com.crmplatform.order.domain.OrderStatus
import com.crmplatform.order.domain.OrderStore
import com.crmplatform.order.domain.OrderSummary
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.data.domain.PageRequest
import org.springframework.data.domain.Sort
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

private val NEWEST_FIRST = Sort.by(Sort.Order.desc("number"), Sort.Order.desc("id"))

@Component
class JpaOrderStore(
  private val orders: OrderRepository,
  private val items: OrderItemRepository,
  private val counters: OrderCounterRepository,
  private val reader: OrderReader,
) : OrderStore {
  @Transactional
  override fun insert(
    workspaceId: UUID,
    fields: OrderFields,
  ): Order {
    // The locked counter row serializes concurrent creates in a workspace, so numbers are unique and gapless.
    val counter = checkNotNull(counters.findForUpdateByWorkspaceId(workspaceId)) { "workspace has no order counter" }
    val number = counter.nextNumber
    counter.nextNumber = number + 1
    counters.saveAndFlush(counter)
    val now = Instant.now(DB_CLOCK)
    val row =
      OrderEntity(
        UUID.randomUUID(),
        workspaceId,
        number,
        fields.customerId,
        fields.dealId,
        OrderStatus.DRAFT,
        fields.notes,
        fields.total,
        fields.externalRef,
        createdAt = now,
        updatedAt = now,
      )
    val saved = orders.saveAndFlush(row)
    saveItems(saved, fields)
    return reader.toDomain(listOf(saved)).single()
  }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    id: UUID,
  ): Order? = active(workspaceId, id)?.let { reader.toDomain(listOf(it)).single() }

  @Transactional
  override fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Order? =
    orders
      .findForUpdateByWorkspaceIdAndId(workspaceId, id)
      ?.takeIf { it.archivedAt == null }
      ?.let { reader.toDomain(listOf(it)).single() }

  @Transactional
  override fun update(
    workspaceId: UUID,
    id: UUID,
    fields: OrderFields,
  ): Order? {
    val row = active(workspaceId, id) ?: return null
    row.customerId = fields.customerId
    row.notes = fields.notes
    row.total = fields.total
    row.updatedAt = Instant.now(DB_CLOCK)
    val saved = orders.saveAndFlush(row)
    items.deleteByWorkspaceIdAndOrderId(workspaceId, id)
    items.flush()
    saveItems(saved, fields)
    return reader.toDomain(listOf(saved)).single()
  }

  @Transactional
  override fun changeStatus(
    workspaceId: UUID,
    id: UUID,
    status: OrderStatus,
    now: Instant,
  ): Order? {
    val row = active(workspaceId, id) ?: return null
    row.status = status
    when (status) {
      OrderStatus.PAID -> row.paidAt = now
      OrderStatus.FULFILLED -> row.fulfilledAt = now
      else -> Unit
    }
    row.updatedAt = now
    return reader.toDomain(listOf(orders.saveAndFlush(row))).single()
  }

  @Transactional
  override fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean {
    val row = orders.findForUpdateByWorkspaceIdAndId(workspaceId, id) ?: return false
    if (row.archivedAt == null) {
      val now = Instant.now(DB_CLOCK)
      row.archivedAt = now
      row.updatedAt = now
      orders.saveAndFlush(row)
    }
    return true
  }

  @Transactional(readOnly = true)
  override fun existsLiveForDeal(
    workspaceId: UUID,
    dealId: UUID,
  ): Boolean {
    val cancelled = OrderStatus.CANCELLED
    return orders.existsByWorkspaceIdAndDealIdAndArchivedAtIsNullAndStatusNot(workspaceId, dealId, cancelled)
  }

  @Transactional(readOnly = true)
  override fun list(
    workspaceId: UUID,
    filter: OrderFilter,
    page: Int,
    size: Int,
  ): OrderPage {
    val base = reader.scoped(workspaceId, filter)
    val withStatus = if (filter.status == null) base else base.and(reader.hasStatus(filter.status))
    val result = orders.findAll(withStatus, PageRequest.of(page, size, NEWEST_FIRST))
    val counts = OrderStatus.entries.associateWith { orders.count(base.and(reader.hasStatus(it))) }
    return OrderPage(reader.toDomain(result.content), page, size, result.totalElements, counts)
  }

  @Transactional(readOnly = true)
  override fun summary(
    workspaceId: UUID,
    monthStart: Instant,
    monthEnd: Instant,
  ): OrderSummary {
    val zero = BigDecimal.ZERO.setScale(2)
    val awaiting = orders.findByWorkspaceIdAndStatusAndArchivedAtIsNull(workspaceId, OrderStatus.DRAFT)
    val revenue =
      orders.findByWorkspaceIdAndStatusInAndPaidAtGreaterThanEqualAndPaidAtLessThanAndArchivedAtIsNull(
        workspaceId,
        listOf(OrderStatus.PAID, OrderStatus.FULFILLED),
        monthStart,
        monthEnd,
      )
    val fulfilled =
      orders.countByWorkspaceIdAndStatusAndFulfilledAtGreaterThanEqualAndFulfilledAtLessThanAndArchivedAtIsNull(
        workspaceId,
        OrderStatus.FULFILLED,
        monthStart,
        monthEnd,
      )
    return OrderSummary(
      awaiting.fold(zero) { sum, o -> sum + o.total },
      revenue.fold(zero) { sum, o -> sum + o.total },
      fulfilled,
    )
  }

  private fun saveItems(
    order: OrderEntity,
    fields: OrderFields,
  ) {
    val rows =
      fields.items.mapIndexed { index, item ->
        OrderItemEntity(
          UUID.randomUUID(),
          order.workspaceId,
          order.id,
          index,
          item.productName,
          item.quantity,
          item.unitPrice,
          item.lineTotal,
        )
      }
    items.saveAllAndFlush(rows)
  }

  private fun active(
    workspaceId: UUID,
    id: UUID,
  ): OrderEntity? = orders.findByWorkspaceIdAndId(workspaceId, id)?.takeIf { it.archivedAt == null }
}

@Configuration
class OrderBeans {
  @Bean
  fun orderService(
    orders: OrderStore,
    customers: CustomerStore,
    deals: DealStore,
    access: WorkspaceAccess,
    audit: AuditTrail,
  ) = OrderService(orders, OrderReferences(customers, deals), access, DB_CLOCK, audit)
}
