package com.crmplatform.deal.api.response

import com.crmplatform.deal.domain.DealStage
import java.math.BigDecimal

data class DealColumnResponse(
  val stage: DealStage,
  val count: Long,
  val total: BigDecimal,
  val deals: List<DealResponse>,
)
