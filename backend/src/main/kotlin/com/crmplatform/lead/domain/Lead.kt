package com.crmplatform.lead.domain

import java.time.Instant
import java.util.UUID

/** CONVERTED is only reached through conversion; it cannot be set through create or update. */
enum class LeadStatus { NEW, CONTACTED, QUALIFIED, LOST, CONVERTED }

enum class LeadSource { WEBSITE, REFERRAL, TRADE_SHOW, EMAIL_CAMPAIGN, OTHER }

data class Lead(
  val id: UUID,
  val workspaceId: UUID,
  val name: String,
  val email: String?,
  val phone: String?,
  val company: String?,
  val source: LeadSource,
  val status: LeadStatus,
  val ownerId: UUID?,
  /** Filled in by the service from the user directory; null when there is no owner. */
  val ownerEmail: String?,
  val notes: String?,
  val createdAt: Instant,
  val updatedAt: Instant,
  val convertedAt: Instant? = null,
  val convertedCustomerId: UUID? = null,
  val convertedContactId: UUID? = null,
)

/** Validated, normalized lead fields (blank optional values become null). */
data class LeadFields(
  val name: String,
  val email: String?,
  val phone: String?,
  val company: String?,
  val source: LeadSource,
  val status: LeadStatus,
  val ownerId: UUID?,
  val notes: String?,
)

/** Which leads a list returns. [unassigned] and [ownerId] are mutually exclusive; [search] is already trimmed. */
data class LeadFilter(
  val status: LeadStatus?,
  val source: LeadSource?,
  val ownerId: UUID?,
  val unassigned: Boolean,
  val search: String?,
)

data class LeadPage(
  val items: List<Lead>,
  val page: Int,
  val size: Int,
  val total: Long,
  /** Counts per status for the same search, source and owner filters, ignoring the status filter. */
  val counts: Map<LeadStatus, Long>,
)
