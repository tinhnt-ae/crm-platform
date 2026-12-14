package com.crmplatform.lead.api.response

data class LeadStatusCounts(
  val new: Long,
  val contacted: Long,
  val qualified: Long,
  val lost: Long,
  val converted: Long,
  val all: Long,
)
