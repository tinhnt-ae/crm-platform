package com.crmplatform.workspace.api.response

import com.crmplatform.workspace.domain.Role
import java.time.Instant
import java.util.UUID

data class WorkspaceResponse(
  val id: UUID,
  val name: String,
  /** The caller's role in this workspace. Informational: the backend decides access. */
  val role: Role,
  val createdAt: Instant,
)
