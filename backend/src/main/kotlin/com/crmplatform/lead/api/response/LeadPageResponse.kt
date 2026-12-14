package com.crmplatform.lead.api.response

data class LeadPageResponse(
  val items: List<LeadResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
  val counts: LeadStatusCounts,
)
