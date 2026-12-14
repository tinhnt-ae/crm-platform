package com.crmplatform.deal.api.request

import com.crmplatform.deal.domain.DealStage

data class DealStageRequest(
  val stage: DealStage? = null,
)
