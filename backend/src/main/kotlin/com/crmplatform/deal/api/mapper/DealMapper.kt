package com.crmplatform.deal.api.mapper

import com.crmplatform.deal.api.request.DealRequest
import com.crmplatform.deal.api.response.DealBoardResponse
import com.crmplatform.deal.api.response.DealColumnResponse
import com.crmplatform.deal.api.response.DealPageResponse
import com.crmplatform.deal.api.response.DealResponse
import com.crmplatform.deal.api.response.DealStageChangeResponse
import com.crmplatform.deal.api.response.DealStageCounts
import com.crmplatform.deal.domain.Deal
import com.crmplatform.deal.domain.DealBoard
import com.crmplatform.deal.domain.DealInput
import com.crmplatform.deal.domain.DealPage
import com.crmplatform.deal.domain.DealStage
import com.crmplatform.deal.domain.DealStageChange

fun DealRequest.toInput() = DealInput(title, customerId, contactId, leadId, ownerId, amount, expectedCloseDate)

fun Deal.toResponse() =
  DealResponse(
    id,
    workspaceId,
    title,
    customerId,
    customerName,
    contactId,
    contactName,
    leadId,
    ownerId,
    ownerEmail,
    amount,
    expectedCloseDate,
    stage,
    closingSoon,
    wonAt,
    lostAt,
    createdAt,
    updatedAt,
  )

fun DealPage.toResponse(): DealPageResponse {
  fun count(stage: DealStage) = counts[stage] ?: 0L
  val stageCounts =
    DealStageCounts(
      count(DealStage.PROSPECTING),
      count(DealStage.QUALIFIED),
      count(DealStage.PROPOSAL),
      count(DealStage.NEGOTIATION),
      count(DealStage.WON),
      count(DealStage.LOST),
      counts.values.sum(),
    )
  return DealPageResponse(items.map { it.toResponse() }, page, size, total, stageCounts)
}

fun DealBoard.toResponse() =
  DealBoardResponse(
    columns.map { DealColumnResponse(it.stage, it.count, it.total, it.deals.map(Deal::toResponse)) },
    openCount,
    openAmount,
    wonThisMonthAmount,
  )

fun DealStageChange.toResponse() = DealStageChangeResponse(id, fromStage, toStage, changedBy, changedAt)
