package com.crmplatform.order.domain

import java.time.Instant
import java.util.UUID

/** Persistence port for orders and their items. Every operation is workspace-scoped and ignores archived orders. */
interface OrderStore {
  /** Takes the next order number of the workspace and stores the order with its items. */
  fun insert(
    workspaceId: UUID,
    fields: OrderFields,
  ): Order

  fun find(
    workspaceId: UUID,
    id: UUID,
  ): Order?

  /** Like [find] but locks the row until the transaction ends. */
  fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Order?

  /** Replaces notes, customer and the whole item list. The deal link and external reference never change. */
  fun update(
    workspaceId: UUID,
    id: UUID,
    fields: OrderFields,
  ): Order?

  /** Sets the status and the paid/fulfilled timestamp that goes with it. Null when not an active order. */
  fun changeStatus(
    workspaceId: UUID,
    id: UUID,
    status: OrderStatus,
    now: Instant,
  ): Order?

  /** Idempotent. Returns false when the order is not in the workspace. */
  fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean

  /** True when a live (not archived, not cancelled) order already exists for the deal. */
  fun existsLiveForDeal(
    workspaceId: UUID,
    dealId: UUID,
  ): Boolean

  /** Newest first (highest number), then id. [page] is zero-based. */
  fun list(
    workspaceId: UUID,
    filter: OrderFilter,
    page: Int,
    size: Int,
  ): OrderPage

  fun summary(
    workspaceId: UUID,
    monthStart: Instant,
    monthEnd: Instant,
  ): OrderSummary
}
