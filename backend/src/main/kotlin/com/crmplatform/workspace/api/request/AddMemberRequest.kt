package com.crmplatform.workspace.api.request

import com.crmplatform.workspace.domain.Role
import io.swagger.v3.oas.annotations.media.Schema

/** Email and role rules are enforced in the domain, after authorization, so outsiders learn nothing. */
data class AddMemberRequest(
  val email: String? = null,
  /** Read as text so an unknown value is rejected by the domain after authorization, not by Jackson before it. */
  @field:Schema(implementation = Role::class, nullable = true)
  val role: String? = null,
)
