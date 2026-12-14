package com.crmplatform.lead.domain

import com.crmplatform.common.domain.MessageKeyException

/** No active lead with that id in the workspace. A lead of another workspace counts as absent. */
class LeadNotFoundException : RuntimeException()

/** The owner is not a member of the workspace (or does not exist). */
class LeadOwnerNotFoundException : RuntimeException()

/** The lead was already converted. */
class LeadAlreadyConvertedException : RuntimeException()

/** A LOST lead must be reopened before it can be converted. */
class LeadLostException : RuntimeException()

/** A converted lead is read-only. */
class LeadConvertedException : RuntimeException()

class InvalidLeadInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
