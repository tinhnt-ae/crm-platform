package com.crmplatform.support.api.request

import com.crmplatform.support.domain.TicketStatus

data class TicketStatusRequest(
  val status: TicketStatus? = null,
)
