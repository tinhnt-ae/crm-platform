package com.crmplatform.activity.api.response

data class ActivityPageResponse(
  val items: List<ActivityResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
  val counts: ActivityTypeCounts,
)
