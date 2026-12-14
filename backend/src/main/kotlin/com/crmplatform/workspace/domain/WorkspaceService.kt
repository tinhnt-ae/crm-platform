package com.crmplatform.workspace.domain

import org.springframework.transaction.annotation.Transactional
import java.util.UUID

const val WORKSPACE_NAME_MAX = 100

@Transactional
class WorkspaceService(
  private val store: WorkspaceStore,
  private val access: WorkspaceAccess,
) {
  fun create(
    userId: UUID,
    name: String?,
  ): WorkspaceView = store.createWithOwner(validName(name), userId)

  @Transactional(readOnly = true)
  fun list(userId: UUID): List<WorkspaceView> = store.listFor(userId)

  @Transactional(readOnly = true)
  fun get(
    userId: UUID,
    workspaceId: UUID,
  ): WorkspaceView = access.require(workspaceId, userId)

  /**
   * Only Owner and Admin may rename. Validation runs after authorization so outsiders learn nothing. The lock
   * serializes this with role changes, so a demoted Admin cannot rename after the demotion commits.
   */
  fun rename(
    userId: UUID,
    workspaceId: UUID,
    name: String?,
  ): WorkspaceView {
    if (!store.lock(workspaceId)) throw WorkspaceNotFoundException()
    val view = access.require(workspaceId, userId, Role.ADMIN)
    val valid = validName(name)
    store.rename(workspaceId, valid)
    return view.copy(name = valid)
  }

  private fun validName(name: String?): String {
    val trimmed = name?.trim().orEmpty()
    if (trimmed.isEmpty()) throw InvalidWorkspaceNameException("workspace.validation.nameBlank")
    if (trimmed.length > WORKSPACE_NAME_MAX) {
      throw InvalidWorkspaceNameException("workspace.validation.nameMax", listOf(WORKSPACE_NAME_MAX))
    }
    return trimmed
  }
}
