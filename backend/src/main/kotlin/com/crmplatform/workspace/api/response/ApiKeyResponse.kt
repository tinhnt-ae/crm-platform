package com.crmplatform.workspace.api.response

import com.crmplatform.workspace.domain.Role
import java.time.Instant
import java.util.UUID

/** A key without its secret. Only `prefix` is shown again after creation. */
data class ApiKeyResponse(
  val id: UUID,
  val name: String,
  val role: Role,
  val prefix: String,
  val createdAt: Instant,
  val lastUsedAt: Instant?,
  val revokedAt: Instant?,
)
