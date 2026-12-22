package com.crmplatform.order

import com.crmplatform.order.domain.InvalidOrderInputException
import com.crmplatform.order.domain.ORDER_ITEMS_MAX
import com.crmplatform.order.domain.ORDER_NOTES_MAX
import com.crmplatform.order.domain.ORDER_PRODUCT_NAME_MAX
import com.crmplatform.order.domain.ORDER_QUANTITY_MAX
import com.crmplatform.order.domain.ORDER_TRANSITIONS
import com.crmplatform.order.domain.OrderFields
import com.crmplatform.order.domain.OrderInput
import com.crmplatform.order.domain.OrderInvalidTransitionException
import com.crmplatform.order.domain.OrderItemFields
import com.crmplatform.order.domain.OrderItemInput
import com.crmplatform.order.domain.OrderStatus
import com.crmplatform.order.domain.requireCanMoveTo
import com.crmplatform.order.domain.validateOrder
import org.junit.jupiter.api.Test
import java.math.BigDecimal
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertFailsWith
import kotlin.test.assertNull

/** Order rules that need no database: status transitions, input validation and totals. */
class OrderRulesTests {
  private val customer = UUID.randomUUID()

  private fun item(
    name: String? = "Widget",
    quantity: Int? = 1,
    price: String? = "10.00",
  ) = OrderItemInput(name, quantity, price?.let(::BigDecimal))

  private fun input(
    customerId: UUID? = customer,
    notes: String? = null,
    items: List<OrderItemInput>? = listOf(item()),
  ) = OrderInput(customerId, null, notes, items)

  private fun invalid(
    expectedKey: String,
    block: () -> Unit,
  ) {
    val ex = assertFailsWith<InvalidOrderInputException>(block = block)
    assertEquals(expectedKey, ex.messageKey)
  }

  // --- transitions ---

  @Test
  fun `a draft can be paid or cancelled but not fulfilled`() {
    OrderStatus.DRAFT.requireCanMoveTo(OrderStatus.PAID)
    OrderStatus.DRAFT.requireCanMoveTo(OrderStatus.CANCELLED)
    assertFailsWith<OrderInvalidTransitionException> { OrderStatus.DRAFT.requireCanMoveTo(OrderStatus.FULFILLED) }
  }

  @Test
  fun `a paid order can be fulfilled or cancelled but not return to draft`() {
    OrderStatus.PAID.requireCanMoveTo(OrderStatus.FULFILLED)
    OrderStatus.PAID.requireCanMoveTo(OrderStatus.CANCELLED)
    assertFailsWith<OrderInvalidTransitionException> { OrderStatus.PAID.requireCanMoveTo(OrderStatus.DRAFT) }
  }

  @Test
  fun `fulfilled and cancelled are final`() {
    listOf(OrderStatus.FULFILLED, OrderStatus.CANCELLED).forEach { from ->
      assertEquals(emptySet(), ORDER_TRANSITIONS.getValue(from))
      OrderStatus.entries.forEach { to ->
        assertFailsWith<OrderInvalidTransitionException>("$from -> $to") { from.requireCanMoveTo(to) }
      }
    }
  }

  // --- validation ---

  @Test
  fun `a valid order is normalized`() {
    val checked = validateOrder(input(notes = "  rush  ", items = listOf(item(name = "  Widget  ", price = "5"))), true)
    assertEquals("rush", checked.notes)
    assertEquals("Widget", checked.items.single().productName)
    assertEquals(BigDecimal("5.00"), checked.items.single().unitPrice)
  }

  @Test
  fun `blank notes become null`() {
    assertNull(validateOrder(input(notes = "   "), true).notes)
  }

  @Test
  fun `customer is required unless the order comes from a deal`() {
    invalid("common.validation.required") { validateOrder(input(customerId = null), customerRequired = true) }
    assertNull(validateOrder(input(customerId = null), customerRequired = false).customerId)
  }

  @Test
  fun `notes longer than the maximum are rejected`() {
    validateOrder(input(notes = "a".repeat(ORDER_NOTES_MAX)), true)
    invalid("common.validation.maxLength") { validateOrder(input(notes = "a".repeat(ORDER_NOTES_MAX + 1)), true) }
  }

  @Test
  fun `item count must be between one and the maximum`() {
    invalid("order.validation.itemsCount") { validateOrder(input(items = null), true) }
    invalid("order.validation.itemsCount") { validateOrder(input(items = emptyList()), true) }
    validateOrder(input(items = List(ORDER_ITEMS_MAX) { item() }), true)
    invalid("order.validation.itemsCount") { validateOrder(input(items = List(ORDER_ITEMS_MAX + 1) { item() }), true) }
  }

  @Test
  fun `product name is required and bounded`() {
    invalid("common.validation.required") { validateOrder(input(items = listOf(item(name = null))), true) }
    invalid("common.validation.required") { validateOrder(input(items = listOf(item(name = "   "))), true) }
    validateOrder(input(items = listOf(item(name = "a".repeat(ORDER_PRODUCT_NAME_MAX)))), true)
    invalid("common.validation.maxLength") {
      validateOrder(input(items = listOf(item(name = "a".repeat(ORDER_PRODUCT_NAME_MAX + 1)))), true)
    }
  }

  @Test
  fun `quantity must be between one and the maximum`() {
    listOf(null, 0, -1, ORDER_QUANTITY_MAX + 1).forEach { q ->
      invalid("order.validation.quantityRange") { validateOrder(input(items = listOf(item(quantity = q))), true) }
    }
    validateOrder(input(items = listOf(item(quantity = 1))), true)
    validateOrder(input(items = listOf(item(quantity = ORDER_QUANTITY_MAX))), true)
  }

  @Test
  fun `unit price rules`() {
    invalid("common.validation.required") { validateOrder(input(items = listOf(item(price = null))), true) }
    invalid("order.validation.unitPriceNegative") { validateOrder(input(items = listOf(item(price = "-0.01"))), true) }
    invalid("order.validation.unitPriceScale") { validateOrder(input(items = listOf(item(price = "1.001"))), true) }
    val overMax = input(items = listOf(item(price = "1000000000.01")))
    invalid("order.validation.unitPriceMax") { validateOrder(overMax, true) }
    validateOrder(input(items = listOf(item(price = "0"))), true)
    validateOrder(input(items = listOf(item(price = "1000000000.00"))), true)
    // Trailing zeros beyond the scale are harmless.
    validateOrder(input(items = listOf(item(price = "1.500"))), true)
  }

  // --- totals ---

  @Test
  fun `line total and order total are derived from quantity and price`() {
    val a = OrderItemFields("A", 3, BigDecimal("19.99"))
    val b = OrderItemFields("B", 2, BigDecimal("0.50"))
    assertEquals(BigDecimal("59.97"), a.lineTotal)
    assertEquals(BigDecimal("1.00"), b.lineTotal)
    assertEquals(BigDecimal("60.97"), OrderFields(customer, null, null, listOf(a, b)).total)
  }

  @Test
  fun `total of no items is zero with two decimals`() {
    assertEquals(BigDecimal("0.00"), OrderFields(customer, null, null, emptyList()).total)
  }
}
