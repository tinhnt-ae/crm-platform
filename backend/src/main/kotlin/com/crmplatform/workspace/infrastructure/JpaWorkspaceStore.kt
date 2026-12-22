package com.crmplatform.workspace.infrastructure

import com.crmplatform.audit.domain.AuditTrail
import com.crmplatform.auth.infrastructure.UserRepository
import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.workspace.domain.MemberRecord
import com.crmplatform.workspace.domain.MemberService
import com.crmplatform.workspace.domain.MemberStore
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.UserDirectory
import com.crmplatform.workspace.domain.UserRef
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
  private val apiKeys: ApiKeyRepository,
) : WorkspaceStore {
  /** One transaction: the workspace row and the owner's membership are committed or rolled back together. */
  @Transactional
  override fun createWithOwner(
    name: String,
    ownerId: UUID,
  ): WorkspaceView {
    val now = Instant.now(DB_CLOCK)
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
  ): WorkspaceView? = members.findRow(workspaceId, userId)?.toView() ?: findAsApiKey(workspaceId, userId)

  /** An active key of this very workspace; a key of another workspace finds nothing, like a non-member. */
  private fun findAsApiKey(
    workspaceId: UUID,
    keyId: UUID,
  ): WorkspaceView? {
    val key = apiKeys.findByWorkspaceIdAndIdAndRevokedAtIsNull(workspaceId, keyId) ?: return null
    return workspaces
      .findById(workspaceId)
      .map { workspace ->
        WorkspaceView(workspace.id, workspace.name, key.role, workspace.createdAt, viaApiKey = true)
      }.orElse(null)
  }

  @Transactional
  override fun rename(
    workspaceId: UUID,
    name: String,
  ) {
    workspaces.rename(workspaceId, name)
  }

  /** Must run inside the caller's transaction; the lock is released when it ends. */
  @Transactional
  override fun lock(workspaceId: UUID): Boolean = workspaces.findForUpdateById(workspaceId) != null

  private fun MembershipRow.toView() = WorkspaceView(workspaceId, name, role, createdAt)
}

@Component
class JpaMemberStore(
  private val members: WorkspaceMemberRepository,
) : MemberStore {
  @Transactional(readOnly = true)
  override fun list(workspaceId: UUID): List<MemberRecord> =
    members.findByWorkspaceIdOrderByCreatedAtAscUserIdAsc(workspaceId).map { it.toRecord() }

  @Transactional(readOnly = true)
  override fun find(
    workspaceId: UUID,
    userId: UUID,
  ): MemberRecord? = members.findByWorkspaceIdAndUserId(workspaceId, userId)?.toRecord()

  @Transactional(readOnly = true)
  override fun countOwners(workspaceId: UUID): Int = members.countByWorkspaceIdAndRole(workspaceId, Role.OWNER)

  @Transactional
  override fun add(
    workspaceId: UUID,
    userId: UUID,
    role: Role,
  ): MemberRecord {
    val row = WorkspaceMemberEntity(UUID.randomUUID(), workspaceId, userId, role, Instant.now(DB_CLOCK))
    return members.saveAndFlush(row).toRecord()
  }

  @Transactional
  override fun changeRole(
    workspaceId: UUID,
    userId: UUID,
    role: Role,
  ) {
    members.findByWorkspaceIdAndUserId(workspaceId, userId)?.let { it.role = role }
    members.flush()
  }

  @Transactional
  override fun remove(
    workspaceId: UUID,
    userId: UUID,
  ) {
    members.deleteByWorkspaceIdAndUserId(workspaceId, userId)
    members.flush()
  }

  private fun WorkspaceMemberEntity.toRecord() = MemberRecord(userId, role, createdAt)
}

/** Reads users through the auth module's repository so the workspace domain never imports auth code. */
@Component
class JpaUserDirectory(
  private val users: UserRepository,
) : UserDirectory {
  @Transactional(readOnly = true)
  override fun findActiveByEmail(email: String): UserRef? =
    users.findByEmail(email)?.takeIf { it.enabled }?.let { UserRef(it.id, it.email) }

  @Transactional(readOnly = true)
  override fun emailsOf(ids: Collection<UUID>): Map<UUID, String> {
    val found = users.findAllById(ids)
    return found.associate { it.id to it.email }
  }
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

  @Bean
  fun memberService(
    workspaces: WorkspaceStore,
    members: MemberStore,
    users: UserDirectory,
    access: WorkspaceAccess,
    audit: AuditTrail,
  ) = MemberService(workspaces, members, users, access, audit)
}
