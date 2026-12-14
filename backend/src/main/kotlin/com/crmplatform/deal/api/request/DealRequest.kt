package com.crmplatform.deal.api.request

import java.math.BigDecimal
import java.time.LocalDate
import java.util.UUID

/** Rules (required title and customer, amount range, reference membership) are enforced in the domain. */
data class DealRequest(
  val title: String? = null,
  val customerId: UUID? = null,
  val contactId: UUID? = null,
  val leadId: UUID? = null,
  val ownerId: UUID? = null,
  val amount: BigDecimal? = null,
  val expectedCloseDate: LocalDate? = null,
)
