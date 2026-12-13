package com.crmplatform.workspace.domain

import java.util.UUID

/**
 * The single entry point for workspace-scoped authorization. Every module that touches workspace data
 * calls [require] first. Membership and role are read from the database on every call: nothing is cached
 * or taken from the token, so a role change applies on the next request.
 */
class WorkspaceAccess(
  private val store: WorkspaceStore,
) {
  /**
   * Returns the caller's view of the workspace when they hold at least [minimum].
   * @throws WorkspaceNotFoundException for an unknown workspace or a non-member (same outcome for both)
   * @throws InsufficientRoleException for a member below [minimum]
   */
  fun require(
    workspaceId: UUID,
    userId: UUID,
    minimum: Role = Role.VIEWER,
  ): WorkspaceView {
    val view = store.find(workspaceId, userId) ?: throw WorkspaceNotFoundException()
    if (!view.role.satisfies(minimum)) throw InsufficientRoleException()
    return view
  }
}
