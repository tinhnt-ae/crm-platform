package com.crmplatform.order.api.request

import java.util.UUID

/**
 * Rules are enforced in the domain. A status or a total in the body is ignored. [dealId] and [externalRef]
 * only count on create; with a deal [customerId] may be left out, because it comes from the deal.
 */
data class OrderRequest(
  val customerId: UUID? = null,
  val dealId: UUID? = null,
  val notes: String? = null,
  val items: List<OrderItemRequest>? = null,
  val externalRef: String? = null,
)
