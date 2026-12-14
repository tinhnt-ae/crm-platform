package com.crmplatform.activity.domain

import com.crmplatform.common.domain.MessageKeyException

/** No active activity with that id in the workspace. An activity of another workspace counts as absent. */
class ActivityNotFoundException : RuntimeException()

class ActivityCustomerNotFoundException : RuntimeException()

/** The contact is missing, archived, or belongs to another customer than the activity's. */
class ActivityContactNotFoundException : RuntimeException()

class ActivityLeadNotFoundException : RuntimeException()

class ActivityDealNotFoundException : RuntimeException()

class ActivityAssigneeNotFoundException : RuntimeException()

class InvalidActivityInputException(
  messageKey: String,
  args: List<Any> = emptyList(),
) : MessageKeyException(messageKey, args)
