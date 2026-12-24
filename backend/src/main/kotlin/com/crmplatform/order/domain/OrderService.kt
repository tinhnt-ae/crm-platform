package com.crmplatform.order.domain

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.audit.domain.changedFields
import com.crmplatform.workspace.domain.InsufficientRoleException
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.transaction.annotation.Transactional
import java.math.BigDecimal
import java.time.Clock
import java.time.YearMonth
import java.time.ZoneOffset
import java.util.UUID

const val ORDER_NOTES_MAX = 2_000
const val ORDER_PRODUCT_NAME_MAX = 200
const val ORDER_SEARCH_MAX = 100
const val ORDER_EXTERNAL_REF_MAX = 200
const val ORDER_PAGE_SIZE_MAX = 100
const val ORDER_ITEMS_MAX = 100
const val ORDER_QUANTITY_MAX = 10_000
const val ORDER_UNIT_PRICE_SCALE = 2

/** Largest unit price, as 1,000,000,000.00: room for currencies without minor units, such as VND. */
val ORDER_UNIT_PRICE_MAX: BigDecimal = BigDecimal("1000000000.00")

/** Roles that may create and change orders. Support and Viewer only read. */
private val WRITERS = setOf(Role.OWNER, Role.ADMIN, Role.SALES)

/**
 * Order rules. Every member reads; Owner, Admin and Sales write. An order belongs to an active customer of the
 * workspace and may come from a WON deal of the same customer (one live order per deal). Totals are computed here,
 * never taken from a client. Items change only while the order is a DRAFT, and the status moves only through
 * [changeStatus] along [ORDER_TRANSITIONS]. Only a DRAFT can be archived.
 */
@Transactional
class OrderService(
  private val orders: OrderStore,
  private val references: OrderReferences,
  private val access: WorkspaceAccess,
  private val clock: Clock,
  private val audit: AuditTrail,
) {
  @Transactional(readOnly = true)
  fun list(
    actorId: UUID,
    workspaceId: UUID,
    filter: OrderFilter,
    page: Int,
    size: Int,
  ): OrderPage {
    access.require(workspaceId, actorId, Role.VIEWER)
    val problem =
      when {
        page < 0 || size < 1 || size > ORDER_PAGE_SIZE_MAX -> {
          InvalidOrderInputException("common.validation.invalidPaging", listOf(ORDER_PAGE_SIZE_MAX))
        }

        (filter.search?.length ?: 0) > ORDER_SEARCH_MAX -> {
          InvalidOrderInputException("common.validation.maxLength", listOf("search", ORDER_SEARCH_MAX))
        }

        (filter.externalRef?.length ?: 0) > ORDER_EXTERNAL_REF_MAX -> {
          InvalidOrderInputException("common.validation.maxLength", listOf("externalRef", ORDER_EXTERNAL_REF_MAX))
        }

        else -> {
          null
        }
      }
    if (problem != null) throw problem
    return orders.list(workspaceId, filter, page, size)
  }

  @Transactional(readOnly = true)
  fun summary(
    actorId: UUID,
    workspaceId: UUID,
  ): OrderSummary {
    access.require(workspaceId, actorId, Role.VIEWER)
    val month = YearMonth.now(clock)
    val start = month.atDay(1).atStartOfDay().toInstant(ZoneOffset.UTC)
    val end =
      month
        .plusMonths(1)
        .atDay(1)
        .atStartOfDay()
        .toInstant(ZoneOffset.UTC)
    return orders.summary(workspaceId, start, end)
  }

  @Transactional(readOnly = true)
  fun get(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ): Order {
    access.require(workspaceId, actorId, Role.VIEWER)
    return orders.find(workspaceId, id) ?: throw OrderNotFoundException()
  }

  /** Throws unless the caller may write orders: not found for an outsider, forbidden for another role. */
  @Transactional(readOnly = true)
  fun requireWriter(
    actorId: UUID,
    workspaceId: UUID,
  ) {
    val view = access.require(workspaceId, actorId, Role.VIEWER)
    if (view.role !in WRITERS) throw InsufficientRoleException()
  }

  fun create(
    actorId: UUID,
    workspaceId: UUID,
    input: OrderInput,
  ): Order {
    requireWriter(actorId, workspaceId)
    val checked = validateOrder(input, customerRequired = input.dealId == null)
    val externalRef = validExternalRef(input.externalRef)
    var customerId = checked.customerId
    if (input.dealId != null) {
      val deal = references.lockWonDeal(workspaceId, input.dealId)
      if (customerId != null && customerId != deal.customerId) {
        throw InvalidOrderInputException("order.validation.customerDealMismatch")
      }
      if (orders.existsLiveForDeal(workspaceId, input.dealId)) throw OrderExistsForDealException()
      customerId = deal.customerId
    }
    val owner = checkNotNull(customerId)
    references.requireActiveCustomer(workspaceId, owner)
    val fields = OrderFields(owner, input.dealId, checked.notes, checked.items, externalRef)
    val created = orders.insert(workspaceId, fields)
    audit.record(workspaceId, actorId, AuditEntityType.ORDER, created.id, AuditAction.CREATED)
    return created
  }

  /** Replaces notes, customer and all items of a DRAFT order. The deal link and external reference never change. */
  fun update(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    input: OrderInput,
  ): Order {
    requireWriter(actorId, workspaceId)
    val checked = validateOrder(input, customerRequired = true)
    val customerId = checkNotNull(checked.customerId)
    val current = lockDraft(workspaceId, id)
    if (customerId != current.customerId) requireCustomerChange(workspaceId, current, customerId)
    val fields = OrderFields(customerId, current.dealId, checked.notes, checked.items, current.externalRef)
    val updated = orders.update(workspaceId, id, fields) ?: throw OrderNotFoundException()
    val before = current.items.map { OrderItemFields(it.productName, it.quantity, it.unitPrice) }
    val changed =
      changedFields(
        Triple("notes", current.notes, fields.notes),
        Triple("customerId", current.customerId, fields.customerId),
        Triple("items", before, fields.items),
      )
    audit.recordUpdate(workspaceId, actorId, AuditEntityType.ORDER, id, changed)
    return updated
  }

  /** Moves an order along [ORDER_TRANSITIONS]. A move to the status it already has changes nothing. */
  fun changeStatus(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
    status: OrderStatus?,
  ): Order {
    requireWriter(actorId, workspaceId)
    val target = status ?: throw InvalidOrderInputException("common.validation.required", listOf("status"))
    val current = orders.findForUpdate(workspaceId, id) ?: throw OrderNotFoundException()
    if (current.status == target) return current
    current.status.requireCanMoveTo(target)
    val moved = checkNotNull(orders.changeStatus(workspaceId, id, target, clock.instant())) { "locked order vanished" }
    audit.record(workspaceId, actorId, AuditEntityType.ORDER, id, AuditAction.STATUS_CHANGED, listOf("status"))
    return moved
  }

  /** Soft delete, idempotent. Only a DRAFT can go; started orders are kept as records and cancelled instead. */
  fun archive(
    actorId: UUID,
    workspaceId: UUID,
    id: UUID,
  ) {
    requireWriter(actorId, workspaceId)
    val current = orders.findForUpdate(workspaceId, id)
    if (current == null) {
      // Already archived is a success that records nothing; an unknown id is not found.
      if (!orders.archive(workspaceId, id)) throw OrderNotFoundException()
      return
    }
    if (current.status != OrderStatus.DRAFT) throw OrderNotArchivableException()
    orders.archive(workspaceId, id)
    audit.record(workspaceId, actorId, AuditEntityType.ORDER, id, AuditAction.ARCHIVED)
  }

  /** Locks an order that may still be edited: it must be active and a DRAFT. */
  private fun lockDraft(
    workspaceId: UUID,
    id: UUID,
  ): Order {
    val current = orders.findForUpdate(workspaceId, id) ?: throw OrderNotFoundException()
    if (current.status != OrderStatus.DRAFT) throw OrderNotEditableException()
    return current
  }

  private fun requireCustomerChange(
    workspaceId: UUID,
    current: Order,
    customerId: UUID,
  ) {
    // An order from a deal stays with the deal's customer.
    if (current.dealId != null) throw InvalidOrderInputException("order.validation.customerDealMismatch")
    // Unchanged references are not re-checked, so an order of an archived customer stays editable.
    references.requireActiveCustomer(workspaceId, customerId)
  }
}
