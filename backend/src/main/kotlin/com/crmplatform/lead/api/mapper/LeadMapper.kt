package com.crmplatform.lead.api.mapper

import com.crmplatform.lead.api.request.LeadRequest
import com.crmplatform.lead.api.response.LeadPageResponse
import com.crmplatform.lead.api.response.LeadResponse
import com.crmplatform.lead.api.response.LeadStatusCounts
import com.crmplatform.lead.domain.Lead
import com.crmplatform.lead.domain.LeadInput
import com.crmplatform.lead.domain.LeadPage
import com.crmplatform.lead.domain.LeadStatus

fun LeadRequest.toInput() = LeadInput(name, email, phone, company, source, status, ownerId, notes)

fun Lead.toResponse() =
  LeadResponse(
    id,
    workspaceId,
    name,
    email,
    phone,
    company,
    source,
    status,
    ownerId,
    ownerEmail,
    notes,
    createdAt,
    updatedAt,
    convertedAt,
    convertedCustomerId,
    convertedContactId,
  )

fun LeadPage.toResponse(): LeadPageResponse {
  fun count(status: LeadStatus) = counts[status] ?: 0L
  val statusCounts =
    LeadStatusCounts(
      count(LeadStatus.NEW),
      count(LeadStatus.CONTACTED),
      count(LeadStatus.QUALIFIED),
      count(LeadStatus.LOST),
      count(LeadStatus.CONVERTED),
      counts.values.sum(),
    )
  return LeadPageResponse(items.map { it.toResponse() }, page, size, total, statusCounts)
}
