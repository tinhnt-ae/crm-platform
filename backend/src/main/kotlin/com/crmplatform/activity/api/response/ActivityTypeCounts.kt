package com.crmplatform.activity.api.response

data class ActivityTypeCounts(
  val task: Long,
  val call: Long,
  val meeting: Long,
  val note: Long,
  val all: Long,
)
