package com.crmplatform.audit.api

import com.crmplatform.audit.api.mapper.toResponse
import com.crmplatform.audit.api.response.AuditPageResponse
import com.crmplatform.audit.domain.AuditAction
import com.crmplatform.audit.domain.AuditEntityType
import com.crmplatform.audit.domain.AuditFilter
import com.crmplatform.audit.domain.AuditService
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.responses.ApiResponse
import io.swagger.v3.oas.annotations.tags.Tag
import org.springframework.format.annotation.DateTimeFormat
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/audit-logs")
@Tag(name = "Audit log")
class AuditController(
  private val audit: AuditService,
) {
  @GetMapping
  @Operation(
    summary =
      "List audit entries, newest first (Owner and Admin only). Read-only: entries cannot be changed. " +
        "Filter by entityType, entityId, actorUserId, action and an inclusive occurredFrom/occurredTo range.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Malformed id, enum or date; invalid paging or range"),
      ApiResponse(responseCode = "401", description = "Unauthorized"),
      ApiResponse(responseCode = "403", description = "Caller is not an Owner or Admin"),
      ApiResponse(responseCode = "404", description = "Unknown workspace or caller is not a member"),
    ],
  )
  fun list(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestParam(required = false) entityType: AuditEntityType?,
    @RequestParam(required = false) entityId: UUID?,
    @RequestParam(required = false) actorUserId: UUID?,
    @RequestParam(required = false) action: AuditAction?,
    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) occurredFrom: Instant?,
    @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) occurredTo: Instant?,
    @RequestParam(defaultValue = "0") page: Int,
    @RequestParam(defaultValue = "20") size: Int,
  ): AuditPageResponse {
    val filter = AuditFilter(entityType, entityId, actorUserId, action, occurredFrom, occurredTo)
    return audit.list(UUID.fromString(jwt.subject), workspaceId, filter, page, size).toResponse()
  }
}
