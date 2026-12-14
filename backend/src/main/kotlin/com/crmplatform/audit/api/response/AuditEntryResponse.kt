package com.crmplatform.audit.api.response

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import java.time.Instant
import java.util.UUID

data class AuditEntryResponse(
  val id: UUID,
  val occurredAt: Instant,
  val actorUserId: UUID,
  val actorEmail: String?,
  val entityType: AuditEntityType,
  val entityId: UUID,
  val action: AuditAction,
  val changedFields: List<String>,
)
