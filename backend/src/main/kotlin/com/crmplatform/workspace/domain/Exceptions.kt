package com.crmplatform.workspace.domain

/** The workspace does not exist or the caller is not a member. Both cases are deliberately indistinguishable. */
class WorkspaceNotFoundException : RuntimeException("Workspace not found")

/** The caller is a member but their role is below the required minimum. */
class InsufficientRoleException : RuntimeException("Insufficient role")

class InvalidWorkspaceNameException(
  message: String,
) : RuntimeException(message)
