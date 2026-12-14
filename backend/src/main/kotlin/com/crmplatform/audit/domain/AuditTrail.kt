package com.crmplatform.audit.domain

import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.util.UUID

/**
 * What the other modules call to record a change. It joins the caller's transaction, so the entry and the
 * change commit or roll back together. Callers record only after the change succeeded.
 */
@Transactional
class AuditTrail(
  private val store: AuditStore,
  private val clock: Clock,
) {
  fun record(
    workspaceId: UUID,
    actorId: UUID,
    entityType: AuditEntityType,
    entityId: UUID,
    action: AuditAction,
    changedFields: List<String> = emptyList(),
  ) {
    val id = UUID.randomUUID()
    store.insert(AuditEntry(id, workspaceId, actorId, clock.instant(), entityType, entityId, action, changedFields))
  }

  /** Records an update; a no-op update (no changed field) records nothing. */
  fun recordUpdate(
    workspaceId: UUID,
    actorId: UUID,
    entityType: AuditEntityType,
    entityId: UUID,
    changedFields: List<String>,
  ) {
    if (changedFields.isEmpty()) return
    record(workspaceId, actorId, entityType, entityId, AuditAction.UPDATED, changedFields)
  }
}

/** Names of the fields whose old and new value differ, in the order given. */
fun changedFields(vararg fields: Triple<String, Any?, Any?>): List<String> {
  val changed = fields.filter { it.second != it.third }
  return changed.map { it.first }
}
