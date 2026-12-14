package com.crmplatform.deal.api.response

data class DealPageResponse(
  val items: List<DealResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
  val counts: DealStageCounts,
)
