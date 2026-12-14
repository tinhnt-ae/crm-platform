package com.crmplatform.activity.domain

/** No active activity with that id in the workspace. An activity of another workspace counts as absent. */
class ActivityNotFoundException : RuntimeException("Activity not found")

class ActivityCustomerNotFoundException : RuntimeException("Customer not found")

/** The contact is missing, archived, or belongs to another customer than the activity's. */
class ActivityContactNotFoundException : RuntimeException("Contact not found")

class ActivityLeadNotFoundException : RuntimeException("Lead not found")

class ActivityDealNotFoundException : RuntimeException("Deal not found")

class ActivityAssigneeNotFoundException : RuntimeException("Assignee is not a member of the workspace")

class InvalidActivityInputException(
  message: String,
) : RuntimeException(message)
