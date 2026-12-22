package com.crmplatform.workspace.infrastructure

import com.crmplatform.workspace.domain.Role
import jakarta.persistence.LockModeType
import org.springframework.data.jpa.repository.JpaRepository
import org.springframework.data.jpa.repository.Lock
import org.springframework.data.jpa.repository.Modifying
import org.springframework.data.jpa.repository.Query
import java.time.Instant
import java.util.UUID

/** A membership joined with its workspace. */
interface MembershipRow {
  val workspaceId: UUID
  val name: String
  val role: Role
  val createdAt: Instant
}

interface WorkspaceRepository : JpaRepository<WorkspaceEntity, UUID> {
  // Kept as @Query: single-statement bulk update, no entity load.
  @Modifying(flushAutomatically = true, clearAutomatically = true)
  @Query("update WorkspaceEntity w set w.name = :name where w.id = :id")
  fun rename(
    id: UUID,
    name: String,
  ): Int

  /** Locks the workspace row until the transaction ends (SELECT ... FOR UPDATE). */
  @Lock(LockModeType.PESSIMISTIC_WRITE)
  fun findForUpdateById(id: UUID): WorkspaceEntity?
}

interface WorkspaceMemberRepository : JpaRepository<WorkspaceMemberEntity, UUID> {
  // Kept as @Query: join projection across two entities that have no mapped association.
  @Query(
    "select w.id as workspaceId, w.name as name, m.role as role, w.createdAt as createdAt " +
      "from WorkspaceMemberEntity m join WorkspaceEntity w on w.id = m.workspaceId " +
      "where m.userId = :userId order by w.createdAt, w.id",
  )
  fun listFor(userId: UUID): List<MembershipRow>

  // Kept as @Query: same join projection, for one membership.
  @Query(
    "select w.id as workspaceId, w.name as name, m.role as role, w.createdAt as createdAt " +
      "from WorkspaceMemberEntity m join WorkspaceEntity w on w.id = m.workspaceId " +
      "where m.workspaceId = :workspaceId and m.userId = :userId",
  )
  fun findRow(
    workspaceId: UUID,
    userId: UUID,
  ): MembershipRow?

  fun findByWorkspaceIdOrderByCreatedAtAscUserIdAsc(workspaceId: UUID): List<WorkspaceMemberEntity>

  fun findByWorkspaceIdAndUserId(
    workspaceId: UUID,
    userId: UUID,
  ): WorkspaceMemberEntity?

  fun countByWorkspaceIdAndRole(
    workspaceId: UUID,
    role: Role,
  ): Int

  fun deleteByWorkspaceIdAndUserId(
    workspaceId: UUID,
    userId: UUID,
  ): Long
}

interface ApiKeyRepository : JpaRepository<ApiKeyEntity, UUID> {
  fun findByWorkspaceIdOrderByCreatedAtDescIdDesc(workspaceId: UUID): List<ApiKeyEntity>

  fun findByWorkspaceIdAndId(
    workspaceId: UUID,
    id: UUID,
  ): ApiKeyEntity?

  fun findByWorkspaceIdAndIdAndRevokedAtIsNull(
    workspaceId: UUID,
    id: UUID,
  ): ApiKeyEntity?

  fun findBySecretHashAndRevokedAtIsNull(secretHash: ByteArray): ApiKeyEntity?

  fun findByIdIn(ids: Collection<UUID>): List<ApiKeyEntity>
}
