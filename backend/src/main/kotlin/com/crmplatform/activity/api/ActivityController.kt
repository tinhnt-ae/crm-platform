package com.crmplatform.activity.api

import com.crmplatform.activity.api.mapper.toInput
import com.crmplatform.activity.api.mapper.toResponse
import com.crmplatform.activity.api.request.ActivityRequest
import com.crmplatform.activity.api.response.ActivityPageResponse
import com.crmplatform.activity.api.response.ActivityResponse
import com.crmplatform.activity.api.response.ActivityTypeCounts
import com.crmplatform.activity.domain.Activity
import com.crmplatform.activity.domain.ActivityFilter
import com.crmplatform.activity.domain.ActivityInput
import com.crmplatform.activity.domain.ActivityPage
import com.crmplatform.activity.domain.ActivityService
import com.crmplatform.activity.domain.ActivityStatus
import com.crmplatform.activity.domain.ActivityType
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.responses.ApiResponse
import io.swagger.v3.oas.annotations.tags.Tag
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

private const val UNAUTHORIZED = "Unauthorized"

private const val FORBIDDEN = "Caller's role may not write activities"

private const val NO_WORKSPACE = "Unknown workspace or caller is not a member"

private const val NO_ACTIVITY = "Unknown workspace, caller is not a member, or no such activity in the workspace"

private const val BAD_REFERENCE =
  "customer_not_found, contact_not_found (missing, archived or of another customer), lead_not_found, " +
    "deal_not_found or assignee_not_found"

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/activities")
@Tag(name = "Activities")
class ActivityController(
  private val activities: ActivityService,
) {
  @GetMapping
  @Operation(
    summary =
      "List activities (any member). Filter by type, status, assigneeId, unassigned, customerId, contactId, " +
        "leadId, dealId and title search. Open ones come first by due time (none last); status=COMPLETED lists " +
        "the newest completion first. counts ignore the type filter.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Malformed id, invalid paging, enum or search"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_WORKSPACE),
    ],
  )
  fun list(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestParam(required = false) type: ActivityType?,
    @RequestParam(required = false) status: ActivityStatus?,
    @RequestParam(required = false) assigneeId: UUID?,
    @RequestParam(defaultValue = "false") unassigned: Boolean,
    @RequestParam(required = false) customerId: UUID?,
    @RequestParam(required = false) contactId: UUID?,
    @RequestParam(required = false) leadId: UUID?,
    @RequestParam(required = false) dealId: UUID?,
    @RequestParam(required = false) search: String?,
    @RequestParam(defaultValue = "0") page: Int,
    @RequestParam(defaultValue = "20") size: Int,
  ): ActivityPageResponse {
    val filter =
      ActivityFilter(type, status, assigneeId, unassigned, customerId, contactId, leadId, dealId, search?.trim())
    return activities.list(UUID.fromString(jwt.subject), workspaceId, filter, page, size).toResponse()
  }

  @GetMapping("/{activityId}")
  @Operation(
    summary = "One activity (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_ACTIVITY),
    ],
  )
  fun get(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable activityId: UUID,
  ): ActivityResponse = activities.get(UUID.fromString(jwt.subject), workspaceId, activityId).toResponse()

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary = "Log an activity, open (Owner, Admin, Sales or Support). A note has no due time.",
    responses = [
      ApiResponse(responseCode = "201", description = "Created"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_WORKSPACE, or $BAD_REFERENCE"),
    ],
  )
  fun create(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestBody body: ActivityRequest,
  ): ActivityResponse = activities.create(UUID.fromString(jwt.subject), workspaceId, body.toInput()).toResponse()

  @PutMapping("/{activityId}")
  @Operation(
    summary =
      "Replace an activity's fields, not its completion; null links and a null assigneeId clear them " +
        "(Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_ACTIVITY, or $BAD_REFERENCE"),
    ],
  )
  fun update(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable activityId: UUID,
    @RequestBody body: ActivityRequest,
  ): ActivityResponse {
    val actor = UUID.fromString(jwt.subject)
    return activities.update(actor, workspaceId, activityId, body.toInput()).toResponse()
  }

  @PostMapping("/{activityId}/complete")
  @Operation(
    summary = "Mark a task, call or meeting done; repeating it changes nothing (Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "A note cannot be completed"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_ACTIVITY),
    ],
  )
  fun complete(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable activityId: UUID,
  ): ActivityResponse {
    val actor = UUID.fromString(jwt.subject)
    return activities.setCompleted(actor, workspaceId, activityId, true).toResponse()
  }

  @PostMapping("/{activityId}/reopen")
  @Operation(
    summary = "Mark a completed activity open again (Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "A note cannot be completed or reopened"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_ACTIVITY),
    ],
  )
  fun reopen(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable activityId: UUID,
  ): ActivityResponse {
    val actor = UUID.fromString(jwt.subject)
    return activities.setCompleted(actor, workspaceId, activityId, false).toResponse()
  }

  @DeleteMapping("/{activityId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Archive an activity (soft delete, idempotent; Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "204", description = "Archived"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_ACTIVITY),
    ],
  )
  fun archive(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable activityId: UUID,
  ) = activities.archive(UUID.fromString(jwt.subject), workspaceId, activityId)
}
