package com.crmplatform.lead.domain

/** No active lead with that id in the workspace. A lead of another workspace counts as absent. */
class LeadNotFoundException : RuntimeException("Lead not found")

/** The owner is not a member of the workspace (or does not exist). */
class LeadOwnerNotFoundException : RuntimeException("Owner is not a member of the workspace")

/** The lead was already converted. */
class LeadAlreadyConvertedException : RuntimeException("Lead is already converted")

/** A LOST lead must be reopened before it can be converted. */
class LeadLostException : RuntimeException("Lead is lost")

/** A converted lead is read-only. */
class LeadConvertedException : RuntimeException("Lead is converted and cannot be changed")

class InvalidLeadInputException(
  message: String,
) : RuntimeException(message)
