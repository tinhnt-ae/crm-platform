package com.crmplatform.customer.api.response

data class CustomerPageResponse(
  val items: List<CustomerResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
)
