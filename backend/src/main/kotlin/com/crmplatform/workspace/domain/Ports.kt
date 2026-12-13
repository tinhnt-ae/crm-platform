package com.crmplatform.workspace.domain

import java.time.Instant
import java.util.UUID

/** A workspace as seen by one user: includes that user's role in it. */
data class WorkspaceView(
  val id: UUID,
  val name: String,
  val role: Role,
  val createdAt: Instant,
)

/** Persistence port for workspaces and memberships. Implemented in infrastructure. */
interface WorkspaceStore {
  /** Creates the workspace and the owner's membership atomically. */
  fun createWithOwner(
    name: String,
    ownerId: UUID,
  ): WorkspaceView

  fun listFor(userId: UUID): List<WorkspaceView>

  /** The workspace as seen by [userId], or null when it does not exist or they are not a member. */
  fun find(
    workspaceId: UUID,
    userId: UUID,
  ): WorkspaceView?

  fun rename(
    workspaceId: UUID,
    name: String,
  )
}
