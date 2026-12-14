package com.crmplatform.contact.api.response

import com.crmplatform.contact.domain.ContactStatus
import java.time.Instant
import java.util.UUID

data class ContactResponse(
  val id: UUID,
  val workspaceId: UUID,
  val customerId: UUID,
  val name: String,
  val email: String?,
  val phone: String?,
  val jobTitle: String?,
  val notes: String?,
  val status: ContactStatus,
  val createdAt: Instant,
  val updatedAt: Instant,
)
