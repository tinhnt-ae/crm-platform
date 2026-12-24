package com.crmplatform.idempotency.infrastructure

import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "idempotency_keys")
class IdempotencyKeyEntity(
  @Id
  @Column(updatable = false)
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(name = "idempotency_key", nullable = false, length = 100, updatable = false)
  var key: String,
  @Column(name = "request_hash", nullable = false, updatable = false)
  var requestHash: ByteArray,
  @Column(name = "entity_id", nullable = false, updatable = false)
  var entityId: UUID,
  @Column(name = "created_at", nullable = false, updatable = false)
  var createdAt: Instant,
)
