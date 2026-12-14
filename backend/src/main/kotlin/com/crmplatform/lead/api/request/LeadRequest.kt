package com.crmplatform.lead.api.request

import com.crmplatform.lead.domain.LeadSource
import com.crmplatform.lead.domain.LeadStatus
import java.util.UUID

/** Rules (required name and source, lengths, email shape, owner membership) are enforced in the domain. */
data class LeadRequest(
  val name: String? = null,
  val email: String? = null,
  val phone: String? = null,
  val company: String? = null,
  val source: LeadSource? = null,
  val status: LeadStatus? = null,
  val ownerId: UUID? = null,
  val notes: String? = null,
)
