package com.crmplatform.audit.infrastructure

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "audit_log")
class AuditEntity(
  @Id
  var id: UUID,
  @Column(name = "workspace_id", nullable = false, updatable = false)
  var workspaceId: UUID,
  @Column(name = "actor_user_id", nullable = false, updatable = false)
  var actorUserId: UUID,
  @Column(name = "occurred_at", nullable = false, updatable = false)
  var occurredAt: Instant,
  @Enumerated(EnumType.STRING)
  @Column(name = "entity_type", nullable = false, updatable = false, length = 16)
  var entityType: AuditEntityType,
  @Column(name = "entity_id", nullable = false, updatable = false)
  var entityId: UUID,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, updatable = false, length = 32)
  var action: AuditAction,
  @Column(name = "changed_fields", nullable = false, updatable = false, length = 500)
  var changedFields: String,
)
