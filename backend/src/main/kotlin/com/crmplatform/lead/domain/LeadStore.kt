package com.crmplatform.lead.domain

import java.util.UUID

/** Persistence port for leads. Every operation is scoped to a workspace and ignores archived leads. */
interface LeadStore {
  fun insert(
    workspaceId: UUID,
    fields: LeadFields,
  ): Lead

  fun find(
    workspaceId: UUID,
    id: UUID,
  ): Lead?

  /** Like [find] but locks the row until the transaction ends, so state checks and the change cannot interleave. */
  fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Lead?

  /** Returns the updated lead, or null when it is not an active lead of the workspace. */
  fun update(
    workspaceId: UUID,
    id: UUID,
    fields: LeadFields,
  ): Lead?

  /** Marks an open lead CONVERTED and records the customer and contact it became. Null when not an active lead. */
  fun markConverted(
    workspaceId: UUID,
    id: UUID,
    customerId: UUID,
    contactId: UUID,
  ): Lead?

  /** Idempotent. Returns false when the lead is not in the workspace. */
  fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean

  /** Sorted by name, then id. [page] is zero-based. Counts ignore [LeadFilter.status]. */
  fun list(
    workspaceId: UUID,
    filter: LeadFilter,
    page: Int,
    size: Int,
  ): LeadPage

  /** Display names for the given ids, scoped to the workspace. Ids that are not in the workspace are absent. */
  fun names(
    workspaceId: UUID,
    ids: Set<UUID>,
  ): Map<UUID, String>
}
