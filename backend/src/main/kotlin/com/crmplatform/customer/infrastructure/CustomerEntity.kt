package com.crmplatform.customer.infrastructure

import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.customer.domain.CustomerStatus
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "customers")
class CustomerEntity(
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
  @Column(columnDefinition = "text")
  var notes: String?,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var status: CustomerStatus = CustomerStatus.ACTIVE,
  @Column(name = "created_at", nullable = false, updatable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
  @Column(name = "updated_at", nullable = false)
  var updatedAt: Instant = Instant.now(DB_CLOCK),
)
