package com.crmplatform.lead.api.request

import java.util.UUID

/** [customerId] null creates a new customer from the lead; otherwise the contact joins that customer. */
data class ConvertLeadRequest(
  val customerId: UUID? = null,
)
