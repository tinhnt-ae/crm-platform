package com.crmplatform.order.api.response

data class OrderStatusCounts(
  val draft: Long,
  val paid: Long,
  val fulfilled: Long,
  val cancelled: Long,
  val all: Long,
)
