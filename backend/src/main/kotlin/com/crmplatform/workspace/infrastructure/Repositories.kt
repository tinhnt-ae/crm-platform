package com.crmplatform.workspace.infrastructure

import com.crmplatform.workspace.domain.Role
import org.springframework.data.jpa.repository.JpaRepository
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
  @Modifying(flushAutomatically = true, clearAutomatically = true)
  @Query("update WorkspaceEntity w set w.name = :name where w.id = :id")
  fun rename(
    id: UUID,
    name: String,
  ): Int
}

interface WorkspaceMemberRepository : JpaRepository<WorkspaceMemberEntity, UUID> {
  @Query(
    "select w.id as workspaceId, w.name as name, m.role as role, w.createdAt as createdAt " +
      "from WorkspaceMemberEntity m join WorkspaceEntity w on w.id = m.workspaceId " +
      "where m.userId = :userId order by w.createdAt, w.id",
  )
  fun listFor(userId: UUID): List<MembershipRow>

  @Query(
    "select w.id as workspaceId, w.name as name, m.role as role, w.createdAt as createdAt " +
      "from WorkspaceMemberEntity m join WorkspaceEntity w on w.id = m.workspaceId " +
      "where m.workspaceId = :workspaceId and m.userId = :userId",
  )
  fun findRow(
    workspaceId: UUID,
    userId: UUID,
  ): MembershipRow?
}
