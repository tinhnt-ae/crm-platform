package com.crmplatform.contact.domain

import java.util.UUID

/** Persistence port for contacts. Every operation is scoped to a workspace; there is no lookup by id alone. */
interface ContactStore {
  fun insert(
    workspaceId: UUID,
    fields: ContactFields,
  ): Contact

  fun find(
    workspaceId: UUID,
    id: UUID,
  ): Contact?

  /** Returns the updated contact, or null when it is not in the workspace. */
  fun update(
    workspaceId: UUID,
    id: UUID,
    fields: ContactFields,
  ): Contact?

  /** Idempotent. Returns false when the contact is not in the workspace. */
  fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean

  /** Sorted by name, then id. [page] is zero-based. A null [customerId] means every customer. */
  fun list(
    workspaceId: UUID,
    status: ContactStatusFilter,
    customerId: UUID?,
    page: Int,
    size: Int,
  ): ContactPage

  /** Display names for the given ids, scoped to the workspace. Ids that are not in the workspace are absent. */
  fun names(
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String>
}
