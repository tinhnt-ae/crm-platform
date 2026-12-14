package com.crmplatform.audit.domain

import java.util.UUID

/** Persistence port for the audit trail. Append-only on purpose: there is no update or delete. */
interface AuditStore {
  fun insert(entry: AuditEntry)

  /** Newest first, ties broken by id. Always scoped to [workspaceId]. */
  fun list(
    workspaceId: UUID,
    filter: AuditFilter,
    page: Int,
    size: Int,
  ): AuditPage
}
