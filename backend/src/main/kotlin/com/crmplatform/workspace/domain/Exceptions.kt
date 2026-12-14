package com.crmplatform.workspace.domain

import com.crmplatform.common.domain.MessageKeyException

/** The workspace does not exist or the caller is not a member. Both cases are deliberately indistinguishable. */
class WorkspaceNotFoundException : RuntimeException()

/** The caller is a member but their role is below the required minimum. */
class InsufficientRoleException : RuntimeException()

class InvalidWorkspaceNameException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)

/** The target user is not a member of the workspace. */
class MemberNotFoundException : RuntimeException()

/** No enabled user has that email. An unknown and a disabled account are deliberately indistinguishable. */
class UserNotFoundException : RuntimeException()

class AlreadyMemberException : RuntimeException()

/** The change would leave the workspace without an Owner. */
class LastOwnerException : RuntimeException()

class InvalidMemberInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
