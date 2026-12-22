package com.crmplatform.audit.domain

import java.time.Instant
import java.util.UUID

/** Who made a change: a member user or a workspace integration key. */
enum class AuditActorType { USER, API_KEY }

enum class AuditEntityType { CUSTOMER, CONTACT, LEAD, DEAL, ACTIVITY, TICKET, ORDER, MEMBER, API_KEY }

enum class AuditAction {
  CREATED,
  UPDATED,
  ARCHIVED,
  STATUS_CHANGED,
  CONVERTED,
  TICKET_MESSAGE_ADDED,
  MEMBER_ADDED,
  MEMBER_ROLE_CHANGED,
  MEMBER_REMOVED,
  API_KEY_CREATED,
  API_KEY_REVOKED,
}

/**
 * One recorded change. [changedFields] holds field names only, never values. [actorUserId] is the id of the user or,
 * when [actorType] is API_KEY, of the integration key that made the change.
 */
data class AuditEntry(
  val id: UUID,
  val workspaceId: UUID,
  val actorUserId: UUID,
  val occurredAt: Instant,
  val entityType: AuditEntityType,
  val entityId: UUID,
  val action: AuditAction,
  val changedFields: List<String>,
  val actorEmail: String? = null,
  val actorType: AuditActorType = AuditActorType.USER,
  val actorApiKeyName: String? = null,
)

/** Which entries a list returns. The bounds are inclusive. */
data class AuditFilter(
  val entityType: AuditEntityType?,
  val entityId: UUID?,
  val actorUserId: UUID?,
  val action: AuditAction?,
  val occurredFrom: Instant?,
  val occurredTo: Instant?,
)

data class AuditPage(
  val items: List<AuditEntry>,
  val page: Int,
  val size: Int,
  val total: Long,
)
