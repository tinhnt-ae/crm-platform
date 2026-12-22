package com.crmplatform.audit.api.mapper

import com.crmplatform.audit.api.response.AuditEntryResponse
import com.crmplatform.audit.api.response.AuditPageResponse
import com.crmplatform.audit.domain.AuditEntry
import com.crmplatform.audit.domain.AuditPage

fun AuditEntry.toResponse(): AuditEntryResponse {
  val fields = changedFields
  return AuditEntryResponse(
    id,
    occurredAt,
    actorUserId,
    actorEmail,
    actorType,
    actorApiKeyName,
    entityType,
    entityId,
    action,
    fields,
  )
}

fun AuditPage.toResponse() = AuditPageResponse(items.map { it.toResponse() }, page, size, total)
