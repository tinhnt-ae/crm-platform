package com.crmplatform.audit.api.response

import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditActorType
import com.crmplatform.audit.domain.AuditEntityType
import java.time.Instant
import java.util.UUID

data class AuditEntryResponse(
  val id: UUID,
  val occurredAt: Instant,
  /** The acting user's id, or the key's id when [actorType] is API_KEY. */
  val actorUserId: UUID,
  val actorEmail: String?,
  val actorType: AuditActorType,
  /** The key's name when [actorType] is API_KEY. */
  val actorApiKeyName: String?,
  val entityType: AuditEntityType,
  val entityId: UUID,
  val action: AuditAction,
  val changedFields: List<String>,
)
