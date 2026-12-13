package com.crmplatform.workspace.domain

import java.util.UUID

const val WORKSPACE_NAME_MAX = 100

class WorkspaceService(
  private val store: WorkspaceStore,
  private val access: WorkspaceAccess,
) {
  fun create(
    userId: UUID,
    name: String?,
  ): WorkspaceView = store.createWithOwner(validName(name), userId)

  fun list(userId: UUID): List<WorkspaceView> = store.listFor(userId)

  fun get(
    userId: UUID,
    workspaceId: UUID,
  ): WorkspaceView = access.require(workspaceId, userId)

  /** Only Owner and Admin may rename. Validation runs after authorization so outsiders learn nothing. */
  fun rename(
    userId: UUID,
    workspaceId: UUID,
    name: String?,
  ): WorkspaceView {
    val view = access.require(workspaceId, userId, Role.ADMIN)
    val valid = validName(name)
    store.rename(workspaceId, valid)
    return view.copy(name = valid)
  }

  private fun validName(name: String?): String {
    val trimmed = name?.trim().orEmpty()
    if (trimmed.isEmpty()) throw InvalidWorkspaceNameException("name must not be blank")
    if (trimmed.length > WORKSPACE_NAME_MAX) {
      throw InvalidWorkspaceNameException("name must be at most $WORKSPACE_NAME_MAX characters")
    }
    return trimmed
  }
}
