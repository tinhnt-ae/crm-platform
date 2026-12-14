package com.crmplatform.deal.api.response

import java.math.BigDecimal

data class DealBoardResponse(
  val columns: List<DealColumnResponse>,
  val openCount: Long,
  val openAmount: BigDecimal,
  val wonThisMonthAmount: BigDecimal,
)
