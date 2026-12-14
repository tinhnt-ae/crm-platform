package com.crmplatform.contact.domain

import com.crmplatform.common.domain.MessageKeyException

/** No contact with that id in the workspace. A contact of another workspace counts as absent. */
class ContactNotFoundException : RuntimeException()

/** The referenced customer is missing, or belongs to another workspace. */
class ContactCustomerNotFoundException : RuntimeException()

/** The referenced customer is archived, so no contact may be attached to it. */
class ContactCustomerArchivedException : RuntimeException()

class InvalidContactInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
