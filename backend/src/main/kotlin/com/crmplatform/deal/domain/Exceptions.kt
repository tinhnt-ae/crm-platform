package com.crmplatform.deal.domain

import com.crmplatform.common.domain.MessageKeyException

/** No active deal with that id in the workspace. A deal of another workspace counts as absent. */
class DealNotFoundException : RuntimeException()

class DealCustomerNotFoundException : RuntimeException()

class DealCustomerArchivedException : RuntimeException()

/** The contact is missing, archived, or belongs to another customer. */
class DealContactNotFoundException : RuntimeException()

class DealLeadNotFoundException : RuntimeException()

class DealOwnerNotFoundException : RuntimeException()

class InvalidDealInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
