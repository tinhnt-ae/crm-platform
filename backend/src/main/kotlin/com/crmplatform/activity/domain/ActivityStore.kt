package com.crmplatform.activity.domain

import java.time.Instant
import java.util.UUID

/** Persistence port for activities. Every operation is scoped to a workspace and ignores archived activities. */
interface ActivityStore {
  fun insert(
    workspaceId: UUID,
    fields: ActivityFields,
  ): Activity

  fun find(
    workspaceId: UUID,
    id: UUID,
  ): Activity?

  /** Like [find] but locks the row until the transaction ends. */
  fun findForUpdate(
    workspaceId: UUID,
    id: UUID,
  ): Activity?

  fun update(
    workspaceId: UUID,
    id: UUID,
    fields: ActivityFields,
  ): Activity?

  /** Sets (or clears, with null) the completion time. Null when not an active activity. */
  fun setCompletedAt(
    workspaceId: UUID,
    id: UUID,
    completedAt: Instant?,
  ): Activity?

  /** Idempotent. Returns false when the activity is not in the workspace. */
  fun archive(
    workspaceId: UUID,
    id: UUID,
  ): Boolean

  /**
   * Open activities come first by due time (none last); completed ones, when [ActivityFilter.status] is
   * COMPLETED, newest completion first. [page] is zero-based.
   */
  fun list(
    workspaceId: UUID,
    filter: ActivityFilter,
    page: Int,
    size: Int,
  ): ActivityPage
}
