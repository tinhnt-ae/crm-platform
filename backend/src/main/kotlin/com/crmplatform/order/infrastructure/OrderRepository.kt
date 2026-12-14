package com.crmplatform.order.infrastructure

import com.crmplatform.order.domain.OrderStatus
import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.JpaSpecificationExecutor
import org.springframework.data.jpa.repository.Lock
import java.math.BigDecimal
import java.time.Instant
import java.util.UUID

/** Only the total of an order, so the summary does not load whole rows. */
interface OrderTotalView {
  val total: BigDecimal
}

interface OrderRepository :
  JpaRepository<OrderEntity, UUID>,
  JpaSpecificationExecutor<OrderEntity> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  fun findForUpdateByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): OrderEntity?

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): OrderEntity?

  fun existsByWorkspaceIdAndDealIdAndArchivedAtIsNullAndStatusNot(
    workspaceId: UUID,
    dealId: UUID,
    status: OrderStatus,
  ): Boolean

  fun findByWorkspaceIdAndStatusAndArchivedAtIsNull(
    workspaceId: UUID,
    status: OrderStatus,
  ): List<OrderTotalView>

  fun findByWorkspaceIdAndStatusInAndPaidAtGreaterThanEqualAndPaidAtLessThanAndArchivedAtIsNull(
    workspaceId: UUID,
    statuses: Collection<OrderStatus>,
    from: Instant,
    to: Instant,
  ): List<OrderTotalView>

  fun countByWorkspaceIdAndStatusAndFulfilledAtGreaterThanEqualAndFulfilledAtLessThanAndArchivedAtIsNull(
    workspaceId: UUID,
    status: OrderStatus,
    from: Instant,
    to: Instant,
  ): Long
}

interface OrderItemRepository : JpaRepository<OrderItemEntity, UUID> {
  fun findByWorkspaceIdAndOrderIdInOrderByPositionAsc(
    workspaceId: UUID,
    orderIds: Collection<UUID>,
  ): List<OrderItemEntity>

  fun deleteByWorkspaceIdAndOrderId(
    workspaceId: UUID,
    orderId: UUID,
  )
}

interface OrderCounterRepository : JpaRepository<OrderCounterEntity, UUID> {
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  fun findForUpdateByWorkspaceId(workspaceId: UUID): OrderCounterEntity?
}
