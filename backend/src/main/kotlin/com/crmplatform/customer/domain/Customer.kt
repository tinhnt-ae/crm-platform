package com.crmplatform.customer.domain

import java.time.Instant
import java.util.UUID

enum class CustomerStatus { ACTIVE, ARCHIVED }

data class Customer(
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

/** Validated, normalized customer fields (blank optional values become null). */
data class CustomerFields(
  val name: String,
  val email: String?,
  val phone: String?,
  val company: String?,
  val notes: String?,
)

data class CustomerPage(
  val items: List<Customer>,
  val page: Int,
  val size: Int,
  val total: Long,
)
