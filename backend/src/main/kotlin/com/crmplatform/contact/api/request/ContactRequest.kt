package com.crmplatform.contact.api.request

import java.util.UUID

/** Rules (required name and customer, lengths, email shape) are enforced in the domain, after authorization. */
data class ContactRequest(
  val customerId: UUID? = null,
  val name: String? = null,
  val email: String? = null,
  val phone: String? = null,
  val jobTitle: String? = null,
  val notes: String? = null,
)
