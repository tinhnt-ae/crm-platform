package com.crmplatform.workspace.domain

/** The workspace does not exist or the caller is not a member. Both cases are deliberately indistinguishable. */
class WorkspaceNotFoundException : RuntimeException("Workspace not found")

/** The caller is a member but their role is below the required minimum. */
class InsufficientRoleException : RuntimeException("Insufficient role")

class InvalidWorkspaceNameException(
  message: String,
) : RuntimeException(message)

/** The target user is not a member of the workspace. */
class MemberNotFoundException : RuntimeException("Member not found")

/** No enabled user has that email. An unknown and a disabled account are deliberately indistinguishable. */
class UserNotFoundException : RuntimeException("User not found")

class AlreadyMemberException : RuntimeException("Already a member")

/** The change would leave the workspace without an Owner. */
class LastOwnerException : RuntimeException("A workspace needs at least one Owner")

class InvalidMemberInputException(
  message: String,
) : RuntimeException(message)
