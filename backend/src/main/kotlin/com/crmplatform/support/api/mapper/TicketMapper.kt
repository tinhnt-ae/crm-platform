package com.crmplatform.support.api.mapper

import com.crmplatform.support.api.request.TicketRequest
import com.crmplatform.support.api.response.TicketMessageResponse
import com.crmplatform.support.api.response.TicketPageResponse
import com.crmplatform.support.api.response.TicketResponse
import com.crmplatform.support.api.response.TicketStatusCounts
import com.crmplatform.support.domain.Ticket
import com.crmplatform.support.domain.TicketInput
import com.crmplatform.support.domain.TicketMessage
import com.crmplatform.support.domain.TicketPage
import com.crmplatform.support.domain.TicketStatus

fun TicketRequest.toInput() = TicketInput(subject, description, customerId, contactId, assigneeId, priority)

fun Ticket.toResponse() =
  TicketResponse(
    id,
    workspaceId,
    subject,
    description,
    customerId,
    customerName,
    contactId,
    contactName,
    assigneeId,
    assigneeEmail,
    status,
    priority,
    resolvedAt,
    closedAt,
    createdAt,
    updatedAt,
  )

fun TicketPage.toResponse(): TicketPageResponse {
  fun count(status: TicketStatus) = counts[status] ?: 0L
  val statusCounts =
    TicketStatusCounts(
      count(TicketStatus.OPEN),
      count(TicketStatus.IN_PROGRESS),
      count(TicketStatus.WAITING),
      count(TicketStatus.RESOLVED),
      count(TicketStatus.CLOSED),
      counts.values.sum(),
    )
  return TicketPageResponse(items.map { it.toResponse() }, page, size, total, statusCounts)
}

fun TicketMessage.toResponse() = TicketMessageResponse(id, ticketId, authorId, authorEmail, body, createdAt)
