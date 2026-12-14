package com.crmplatform.lead.api.response

import com.crmplatform.lead.domain.LeadSource
import com.crmplatform.lead.domain.LeadStatus
import java.time.Instant
import java.util.UUID

data class LeadResponse(
  val id: UUID,
  val workspaceId: UUID,
  val name: String,
  val email: String?,
  val phone: String?,
  val company: String?,
  val source: LeadSource,
  val status: LeadStatus,
  val ownerId: UUID?,
  val ownerEmail: String?,
  val notes: String?,
  val createdAt: Instant,
  val updatedAt: Instant,
  val convertedAt: Instant?,
  val convertedCustomerId: UUID?,
  val convertedContactId: UUID?,
)
