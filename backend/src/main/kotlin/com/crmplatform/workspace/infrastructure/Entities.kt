package com.crmplatform.workspace.infrastructure

import com.crmplatform.common.domain.DB_CLOCK
import com.crmplatform.workspace.domain.Role
import jakarta.persistence.Column
import jakarta.persistence.Entity
import jakarta.persistence.EnumType
import jakarta.persistence.Enumerated
import jakarta.persistence.Id
import jakarta.persistence.Table
import java.time.Instant
import java.util.UUID

@Entity
@Table(name = "workspaces")
class WorkspaceEntity(
  @Id
  var id: UUID,
  @Column(nullable = false, length = 100)
  var name: String,
  @Column(name = "created_at", nullable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
)

@Entity
@Table(name = "workspace_members")
class WorkspaceMemberEntity(
  @Id
  var id: UUID,
  @Column(name = "workspace_id", nullable = false)
  var workspaceId: UUID,
  @Column(name = "user_id", nullable = false)
  var userId: UUID,
  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 16)
  var role: Role,
  @Column(name = "created_at", nullable = false)
  var createdAt: Instant = Instant.now(DB_CLOCK),
)
