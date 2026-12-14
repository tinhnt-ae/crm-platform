package com.crmplatform.workspace.api.response

import com.crmplatform.workspace.domain.Role
import java.time.Instant
import java.util.UUID

data class MemberResponse(
  val userId: UUID,
  val email: String,
  val role: Role,
  val joinedAt: Instant,
  /** What the caller may do with this row. The backend still enforces every action. */
  val permissions: MemberPermissionsResponse,
)
