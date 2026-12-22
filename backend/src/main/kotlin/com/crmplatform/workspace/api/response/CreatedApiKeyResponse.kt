package com.crmplatform.workspace.api.response

import com.crmplatform.workspace.domain.Role
import java.time.Instant
import java.util.UUID

/** The key just created. [key] is the full secret, returned only this once: it is never stored. */
data class CreatedApiKeyResponse(
  val id: UUID,
  val name: String,
  val role: Role,
  val prefix: String,
  val createdAt: Instant,
  val key: String,
)
