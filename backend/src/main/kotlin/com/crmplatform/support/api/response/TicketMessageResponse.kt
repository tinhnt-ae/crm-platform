package com.crmplatform.support.api.response

import java.time.Instant
import java.util.UUID

data class TicketMessageResponse(
  val id: UUID,
  val ticketId: UUID,
  val authorId: UUID?,
  val authorEmail: String?,
  val body: String,
  val createdAt: Instant,
)
