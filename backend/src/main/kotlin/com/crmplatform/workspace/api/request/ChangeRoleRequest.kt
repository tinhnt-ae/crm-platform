package com.crmplatform.workspace.api.request

import com.crmplatform.workspace.domain.Role
import io.swagger.v3.oas.annotations.media.Schema

data class ChangeRoleRequest(
  @field:Schema(implementation = Role::class, nullable = true)
  val role: String? = null,
)
