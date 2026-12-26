package com.crmplatform.customer.domain

import java.util.UUID

/** Persistence port for customers. Every operation is scoped to a workspace; there is no lookup by id alone. */
interface CustomerStore {
  fun insert(
    workspaceId: UUID,
    fields: CustomerFields,
  ): Customer

  fun find(
    workspaceId: UUID,
    id: UUID,
  ): Customer?

  /** Returns the updated customer, or null when it is not in the workspace. */
  fun update(
    workspaceId: UUID,
    id: UUID,
    fields: CustomerFields,
  ): Customer?

  /** Idempotent. Returns false when the customer is not in the workspace. */
  fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean

  fun countActive(workspaceId: UUID): Long

  /**
   * Sorted by name, then id. [page] is zero-based. A non-blank [query] keeps customers whose name, email, phone or
   * company contains it, ignoring case and accents; `%` and `_` in it are literal.
   */
  fun list(
    workspaceId: UUID,
    status: CustomerStatus,
    query: String?,
    page: Int,
    size: Int,
  ): CustomerPage

  /** Display names for the given ids, scoped to the workspace. Ids that are not in the workspace are absent. */
  fun names(
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String>
}
