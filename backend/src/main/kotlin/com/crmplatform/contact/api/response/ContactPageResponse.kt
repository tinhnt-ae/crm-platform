package com.crmplatform.contact.api.response

data class ContactPageResponse(
  val items: List<ContactResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
)
