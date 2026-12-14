package com.crmplatform.audit.api.response

data class AuditPageResponse(
  val items: List<AuditEntryResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
)
