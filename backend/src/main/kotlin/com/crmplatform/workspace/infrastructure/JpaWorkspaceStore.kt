package com.crmplatform.workspace.infrastructure

import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.WorkspaceAccess
import com.crmplatform.workspace.domain.WorkspaceService
import com.crmplatform.workspace.domain.WorkspaceStore
import com.crmplatform.workspace.domain.WorkspaceView
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Instant
import java.util.UUID

@Component
class JpaWorkspaceStore(
  private val workspaces: WorkspaceRepository,
  private val members: WorkspaceMemberRepository,
) : WorkspaceStore {
  /** One transaction: the workspace row and the owner's membership are committed or rolled back together. */
  @Transactional
  override fun createWithOwner(
    name: String,
    ownerId: UUID,
  ): WorkspaceView {
    val now = Instant.now()
    val workspace = workspaces.save(WorkspaceEntity(UUID.randomUUID(), name, now))
    members.save(WorkspaceMemberEntity(UUID.randomUUID(), workspace.id, ownerId, Role.OWNER, now))
    members.flush()
    return WorkspaceView(workspace.id, workspace.name, Role.OWNER, workspace.createdAt)
  }

  @Transactional(readOnly = true)
  override fun listFor(userId: UUID): List<WorkspaceView> = members.listFor(userId).map { it.toView() }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    userId: UUID,
  ): WorkspaceView? = members.findRow(workspaceId, userId)?.toView()

  @Transactional
  override fun rename(
    workspaceId: UUID,
    name: String,
  ) {
    workspaces.rename(workspaceId, name)
  }

  private fun MembershipRow.toView() = WorkspaceView(workspaceId, name, role, createdAt)
}

@Configuration
class WorkspaceBeans {
  @Bean
  fun workspaceAccess(store: WorkspaceStore) = WorkspaceAccess(store)

  @Bean
  fun workspaceService(
    store: WorkspaceStore,
    access: WorkspaceAccess,
  ) = WorkspaceService(store, access)
}
