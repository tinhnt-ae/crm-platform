package com.crmplatform.workspace.api.mapper

import com.crmplatform.workspace.api.response.MemberPermissionsResponse
import com.crmplatform.workspace.api.response.MemberResponse
import com.crmplatform.workspace.domain.MemberEntry

fun MemberEntry.toResponse() =
  MemberResponse(
    userId,
    email,
    role,
    joinedAt,
    MemberPermissionsResponse(permissions.canChangeRole, permissions.canRemove, permissions.assignableRoles),
  )
