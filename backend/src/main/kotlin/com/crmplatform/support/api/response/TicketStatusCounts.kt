package com.crmplatform.support.api.response

data class TicketStatusCounts(
  val open: Long,
  val inProgress: Long,
  val waiting: Long,
  val resolved: Long,
  val closed: Long,
  val all: Long,
)
