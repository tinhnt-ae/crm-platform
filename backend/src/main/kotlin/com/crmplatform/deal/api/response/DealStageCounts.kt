package com.crmplatform.deal.api.response

data class DealStageCounts(
  val prospecting: Long,
  val qualified: Long,
  val proposal: Long,
  val negotiation: Long,
  val won: Long,
  val lost: Long,
  val all: Long,
)
