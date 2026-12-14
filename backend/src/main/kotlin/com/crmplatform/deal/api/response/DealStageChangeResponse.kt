package com.crmplatform.deal.api.response

import com.crmplatform.deal.domain.DealStage
import java.time.Instant
import java.util.UUID

data class DealStageChangeResponse(
  val id: UUID,
  val fromStage: DealStage,
  val toStage: DealStage,
  val changedBy: UUID?,
  val changedAt: Instant,
)
