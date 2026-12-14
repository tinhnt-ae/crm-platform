package com.crmplatform.activity.api.mapper

import com.crmplatform.activity.api.request.ActivityRequest
import com.crmplatform.activity.api.response.ActivityPageResponse
import com.crmplatform.activity.api.response.ActivityResponse
import com.crmplatform.activity.api.response.ActivityTypeCounts
import com.crmplatform.activity.domain.Activity
import com.crmplatform.activity.domain.ActivityInput
import com.crmplatform.activity.domain.ActivityPage
import com.crmplatform.activity.domain.ActivityType

fun ActivityRequest.toInput() =
  ActivityInput(
    type,
    title,
    notes,
    dueAt,
    customerId,
    contactId,
    leadId,
    dealId,
    assigneeId,
  )

fun Activity.toResponse() =
  ActivityResponse(
    id,
    workspaceId,
    type,
    title,
    notes,
    dueAt,
    customerId,
    contactId,
    leadId,
    dealId,
    relatedName,
    assigneeId,
    assigneeEmail,
    completedAt != null,
    completedAt,
    overdue,
    createdAt,
    updatedAt,
  )

fun ActivityPage.toResponse(): ActivityPageResponse {
  fun count(type: ActivityType) = counts[type] ?: 0L
  val typeCounts =
    ActivityTypeCounts(
      count(ActivityType.TASK),
      count(ActivityType.CALL),
      count(ActivityType.MEETING),
      count(ActivityType.NOTE),
      counts.values.sum(),
    )
  return ActivityPageResponse(items.map { it.toResponse() }, page, size, total, typeCounts)
}
