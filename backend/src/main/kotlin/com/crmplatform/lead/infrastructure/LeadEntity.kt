package com.crmplatform.lead.infrastructure

import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.lead.domain.LeadSource
import com.crmplatform.lead.domain.LeadStatus
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "leads")
class LeadEntity(
  @Id
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(nullable = false, length = 200)
  var name: String,
  @Column(length = 254)
  var email: String?,
  @Column(length = 50)
  var phone: String?,
  @Column(length = 200)
  var company: String?,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var source: LeadSource,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var status: LeadStatus,
  @Column(name = "owner_id")
  var ownerId: UUID?,
  @Column(columnDefinition = "text")
  var notes: String?,
  @Column(name = "archived_at")
  var archivedAt: Instant? = null,
  @Column(name = "created_at", nullable = false, updatable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
  @Column(name = "updated_at", nullable = false)
  var updatedAt: Instant = Instant.now(DB_CLOCK),
  @Column(name = "converted_at")
  var convertedAt: Instant? = null,
  @Column(name = "converted_customer_id")
  var convertedCustomerId: UUID? = null,
  @Column(name = "converted_contact_id")
  var convertedContactId: UUID? = null,
)
