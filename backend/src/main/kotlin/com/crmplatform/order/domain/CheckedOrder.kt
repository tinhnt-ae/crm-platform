package com.crmplatform.order.domain

import java.math.BigDecimal
import java.util.UUID

internal class CheckedOrder(
  val customerId: UUID?,
  val notes: String?,
  val items: List<OrderItemFields>,
)

internal fun validateOrder(
  input: OrderInput,
  customerRequired: Boolean,
): CheckedOrder {
  val notes = input.notes?.trim()?.takeIf { it.isNotEmpty() }
  val problem =
    when {
      customerRequired && input.customerId == null -> {
        InvalidOrderInputException("common.validation.required", listOf("customerId"))
      }

      (notes?.length ?: 0) > ORDER_NOTES_MAX -> {
        InvalidOrderInputException("common.validation.maxLength", listOf("notes", ORDER_NOTES_MAX))
      }

      input.items.isNullOrEmpty() || input.items.size > ORDER_ITEMS_MAX -> {
        InvalidOrderInputException("order.validation.itemsCount", listOf(ORDER_ITEMS_MAX))
      }

      else -> {
        null
      }
    }
  if (problem != null) throw problem
  return CheckedOrder(input.customerId, notes, checkNotNull(input.items).map(::validOrderItem))
}

/** Opaque to the CRM: only trimmed and limited in length. */
internal fun validExternalRef(value: String?): String? {
  val ref = value?.trim()?.takeIf { it.isNotEmpty() } ?: return null
  if (ref.length > ORDER_EXTERNAL_REF_MAX) {
    throw InvalidOrderInputException("common.validation.maxLength", listOf("externalRef", ORDER_EXTERNAL_REF_MAX))
  }
  return ref
}

private fun validOrderItem(item: OrderItemInput): OrderItemFields {
  val name = item.productName?.trim().orEmpty()
  val quantity = item.quantity
  val price = item.unitPrice
  val problem =
    when {
      name.isEmpty() -> {
        InvalidOrderInputException("common.validation.required", listOf("productName"))
      }

      name.length > ORDER_PRODUCT_NAME_MAX -> {
        InvalidOrderInputException("common.validation.maxLength", listOf("productName", ORDER_PRODUCT_NAME_MAX))
      }

      quantity == null || quantity < 1 || quantity > ORDER_QUANTITY_MAX -> {
        InvalidOrderInputException("order.validation.quantityRange", listOf(1, ORDER_QUANTITY_MAX))
      }

      price == null -> {
        InvalidOrderInputException("common.validation.required", listOf("unitPrice"))
      }

      price.signum() < 0 -> {
        InvalidOrderInputException("order.validation.unitPriceNegative")
      }

      price.stripTrailingZeros().scale() > ORDER_UNIT_PRICE_SCALE -> {
        InvalidOrderInputException("order.validation.unitPriceScale", listOf(ORDER_UNIT_PRICE_SCALE))
      }

      price > ORDER_UNIT_PRICE_MAX -> {
        InvalidOrderInputException("order.validation.unitPriceMax", listOf(ORDER_UNIT_PRICE_MAX.toPlainString()))
      }

      else -> {
        null
      }
    }
  if (problem != null) throw problem
  return OrderItemFields(name, checkNotNull(quantity), checkNotNull(price).setScale(ORDER_UNIT_PRICE_SCALE))
}
