package com.crmplatform.workspace.domain

import java.time.Instant
import java.util.UUID

/**
 * A workspace as seen by one caller: a member user, or an integration key of that workspace ([viaApiKey]), with the
 * caller's role in it.
 */
data class WorkspaceView(
  val id: UUID,
  val name: String,
  val role: Role,
  val createdAt: Instant,
  val viaApiKey: Boolean = false,
)

/** Persistence port for workspaces and memberships. Implemented in infrastructure. */
interface WorkspaceStore {
  /** Creates the workspace and the owner's membership atomically. */
  fun createWithOwner(
    name: String,
    ownerId: UUID,
  ): WorkspaceView

  fun listFor(userId: UUID): List<WorkspaceView>

  /**
   * The workspace as seen by [userId], or null when it does not exist or they are not a member. [userId] may also be
   * the id of an active (not revoked) API key of that workspace: the view then carries the key's role.
   */
  fun find(
    workspaceId: UUID,
    userId: UUID,
  ): WorkspaceView?

  fun rename(
    workspaceId: UUID,
    name: String,
  )

  /**
   * Takes a row lock on the workspace until the surrounding transaction ends, so membership changes and
   * renames of one workspace run one at a time. Returns false when the workspace does not exist.
   */
  fun lock(workspaceId: UUID): Boolean
}

/** One membership row. */
data class MemberRecord(
  val userId: UUID,
  val role: Role,
  val joinedAt: Instant,
)

/** Persistence port for the members of a workspace. Callers hold the workspace lock when they mutate. */
interface MemberStore {
  fun list(workspaceId: UUID): List<MemberRecord>

  fun find(
    workspaceId: UUID,
    userId: UUID,
  ): MemberRecord?

  fun countOwners(workspaceId: UUID): Int

  fun add(
    workspaceId: UUID,
    userId: UUID,
    role: Role,
  ): MemberRecord

  fun changeRole(
    workspaceId: UUID,
    userId: UUID,
    role: Role,
  )

  fun remove(
    workspaceId: UUID,
    userId: UUID,
  )
}

data class UserRef(
  val id: UUID,
  val email: String,
)

/** Read-only view of registered users; keeps this module independent of the auth module. */
interface UserDirectory {
  /** An enabled user by normalized (trimmed, lowercase) email, or null. A disabled user counts as absent. */
  fun findActiveByEmail(email: String): UserRef?

  fun emailsOf(ids: Collection<UUID>): Map<UUID, String>
}
