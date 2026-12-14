package com.crmplatform.deal.domain

/** No active deal with that id in the workspace. A deal of another workspace counts as absent. */
class DealNotFoundException : RuntimeException("Deal not found")

class DealCustomerNotFoundException : RuntimeException("Customer not found")

class DealCustomerArchivedException : RuntimeException("Customer is archived")

/** The contact is missing, archived, or belongs to another customer. */
class DealContactNotFoundException : RuntimeException("Contact not found")

class DealLeadNotFoundException : RuntimeException("Lead not found")

class DealOwnerNotFoundException : RuntimeException("Owner is not a member of the workspace")

class InvalidDealInputException(
  message: String,
) : RuntimeException(message)
