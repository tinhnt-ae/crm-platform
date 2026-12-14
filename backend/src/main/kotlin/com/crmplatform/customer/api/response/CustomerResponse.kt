package com.crmplatform.customer.api.response

import com.crmplatform.customer.domain.CustomerStatus
import java.time.Instant
import java.util.UUID

data class CustomerResponse(
  val id: UUID,
  val workspaceId: UUID,
  val name: String,
  val email: String?,
  val phone: String?,
  val company: String?,
  val notes: String?,
  val status: CustomerStatus,
  val createdAt: Instant,
  val updatedAt: Instant,
)
