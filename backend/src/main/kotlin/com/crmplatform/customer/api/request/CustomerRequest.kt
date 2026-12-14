package com.crmplatform.customer.api.request

/** Rules (required name, lengths, email shape) are enforced in the domain, after authorization. */
data class CustomerRequest(
  val name: String? = null,
  val email: String? = null,
  val phone: String? = null,
  val company: String? = null,
  val notes: String? = null,
)
