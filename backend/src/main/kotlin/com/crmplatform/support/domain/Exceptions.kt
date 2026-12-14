package com.crmplatform.support.domain

import com.crmplatform.common.domain.MessageKeyException

/** No active ticket with that id in the workspace. A ticket of another workspace counts as absent. */
class TicketNotFoundException : RuntimeException()

class TicketCustomerNotFoundException : RuntimeException()

class TicketCustomerArchivedException : RuntimeException()

/** The contact is missing, archived, or belongs to another customer. */
class TicketContactNotFoundException : RuntimeException()

class TicketAssigneeNotFoundException : RuntimeException()

/** Messages cannot be added to a closed ticket. */
class TicketClosedException : RuntimeException()

class InvalidTicketInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
