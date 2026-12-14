package com.crmplatform.support.api.response

data class TicketPageResponse(
  val items: List<TicketResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
  val counts: TicketStatusCounts,
)
