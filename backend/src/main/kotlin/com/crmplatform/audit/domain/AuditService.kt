package com.crmplatform.audit.domain

import com.crmplatform.workspace.domain.ApiKeyDirectory
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.WorkspaceAccess
import org.springframework.transaction.annotation.Transactional
import java.util.UUID

const val AUDIT_PAGE_SIZE_MAX = 100

/** Reading the audit trail. Only Owner and Admin may; nobody may change it. */
@Transactional(readOnly = true)
class AuditService(
  private val store: AuditStore,
  private val users: UserDirectory,
  private val access: WorkspaceAccess,
  private val apiKeys: ApiKeyDirectory,
) {
  fun list(
    actorId: UUID,
    workspaceId: UUID,
    filter: AuditFilter,
    page: Int,
    size: Int,
  ): AuditPage {
    access.require(workspaceId, actorId, Role.ADMIN)
    if (page < 0 || size < 1 || size > AUDIT_PAGE_SIZE_MAX) {
      throw InvalidAuditInputException("common.validation.invalidPaging", listOf(AUDIT_PAGE_SIZE_MAX))
    }
    val from = filter.occurredFrom
    val to = filter.occurredTo
    if (from != null && to != null && from.isAfter(to)) {
      throw InvalidAuditInputException("audit.validation.invalidRange")
    }
    val result = store.list(workspaceId, filter, page, size)
    val actorIds = result.items.map { it.actorUserId }.toSet()
    val emails = users.emailsOf(actorIds)
    // Ids that are not users may be integration keys. A deleted user stays a USER with no email.
    val keyNames = apiKeys.namesOf(actorIds - emails.keys)
    return result.copy(items = result.items.map { it.withActor(emails, keyNames) })
  }

  private fun AuditEntry.withActor(
    emails: Map<UUID, String>,
    keyNames: Map<UUID, String>,
  ): AuditEntry {
    val keyName = keyNames[actorUserId] ?: return copy(actorEmail = emails[actorUserId])
    return copy(actorType = AuditActorType.API_KEY, actorApiKeyName = keyName)
  }
}
