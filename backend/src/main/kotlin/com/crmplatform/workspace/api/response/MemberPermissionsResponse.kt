package com.crmplatform.workspace.api.response

import com.crmplatform.workspace.domain.Role

data class MemberPermissionsResponse(
  val canChangeRole: Boolean,
  val canRemove: Boolean,
  /** Roles the caller may give this member. Empty when the caller may not change them. */
  val assignableRoles: List<Role>,
)
