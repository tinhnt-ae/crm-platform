package com.crmplatform.contact.domain

import java.time.Instant
import java.util.UUID

enum class ContactStatus { ACTIVE, ARCHIVED }

/** Which contacts a list returns. */
enum class ContactStatusFilter { ACTIVE, ARCHIVED, ALL }

data class Contact(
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

/** Validated, normalized contact fields (blank optional values become null). */
data class ContactFields(
  val customerId: UUID,
  val name: String,
  val email: String?,
  val phone: String?,
  val jobTitle: String?,
  val notes: String?,
)

data class ContactPage(
  val items: List<Contact>,
  val page: Int,
  val size: Int,
  val total: Long,
)
