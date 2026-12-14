package com.crmplatform.deal.api

import com.crmplatform.deal.api.mapper.toInput
import com.crmplatform.deal.api.mapper.toResponse
import com.crmplatform.deal.api.request.DealRequest
import com.crmplatform.deal.api.request.DealStageRequest
import com.crmplatform.deal.api.response.DealBoardResponse
import com.crmplatform.deal.api.response.DealColumnResponse
import com.crmplatform.deal.api.response.DealPageResponse
import com.crmplatform.deal.api.response.DealResponse
import com.crmplatform.deal.api.response.DealStageChangeResponse
import com.crmplatform.deal.api.response.DealStageCounts
import com.crmplatform.deal.domain.Deal
import com.crmplatform.deal.domain.DealBoard
import com.crmplatform.deal.domain.DealFilter
import com.crmplatform.deal.domain.DealInput
import com.crmplatform.deal.domain.DealPage
import com.crmplatform.deal.domain.DealService
import com.crmplatform.deal.domain.DealStage
import com.crmplatform.deal.domain.DealStageChange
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
import java.math.BigDecimal
import java.time.Instant
import java.time.LocalDate
import java.util.UUID

private const val UNAUTHORIZED = "Unauthorized"

private const val FORBIDDEN = "Caller's role may not write deals"

private const val NO_WORKSPACE = "Unknown workspace or caller is not a member"

private const val NO_DEAL = "Unknown workspace, caller is not a member, or no such deal in the workspace"

private const val BAD_REFERENCE =
  "customer_not_found, contact_not_found (missing, archived or of another customer), lead_not_found or owner_not_found"

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/deals")
@Tag(name = "Deals")
class DealController(
  private val deals: DealService,
) {
  @GetMapping
  @Operation(
    summary =
      "List deals by expected close date (any member). Filter by stage, ownerId, unassigned, customerId and " +
        "title search. counts ignore the stage filter.",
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
    @RequestParam(required = false) stage: DealStage?,
    @RequestParam(required = false) ownerId: UUID?,
    @RequestParam(defaultValue = "false") unassigned: Boolean,
    @RequestParam(required = false) customerId: UUID?,
    @RequestParam(required = false) search: String?,
    @RequestParam(defaultValue = "0") page: Int,
    @RequestParam(defaultValue = "20") size: Int,
  ): DealPageResponse {
    val filter = DealFilter(stage, ownerId, unassigned, customerId, search?.trim())
    return deals.list(UUID.fromString(jwt.subject), workspaceId, filter, page, size).toResponse()
  }

  @GetMapping("/board")
  @Operation(
    summary =
      "Pipeline board (any member): the five open and won stages with full count and total, at most 50 cards each, " +
        "optionally for one owner or unassigned. openCount, openAmount and wonThisMonthAmount are workspace-wide.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Malformed id, or ownerId combined with unassigned"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_WORKSPACE),
    ],
  )
  fun board(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestParam(required = false) ownerId: UUID?,
    @RequestParam(defaultValue = "false") unassigned: Boolean,
  ): DealBoardResponse = deals.board(UUID.fromString(jwt.subject), workspaceId, ownerId, unassigned).toResponse()

  @GetMapping("/{dealId}")
  @Operation(
    summary = "One deal (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_DEAL),
    ],
  )
  fun get(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable dealId: UUID,
  ): DealResponse = deals.get(UUID.fromString(jwt.subject), workspaceId, dealId).toResponse()

  @GetMapping("/{dealId}/stage-history")
  @Operation(
    summary = "Stage changes of a deal, oldest first (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_DEAL),
    ],
  )
  fun history(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable dealId: UUID,
  ): List<DealStageChangeResponse> =
    deals.history(UUID.fromString(jwt.subject), workspaceId, dealId).map {
      it.toResponse()
    }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary = "Create a deal in PROSPECTING (Owner, Admin, Sales or Support). A stage in the body is ignored.",
    responses = [
      ApiResponse(responseCode = "201", description = "Created"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_WORKSPACE, or $BAD_REFERENCE"),
      ApiResponse(responseCode = "409", description = "customer_archived"),
    ],
  )
  fun create(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestBody body: DealRequest,
  ): DealResponse = deals.create(UUID.fromString(jwt.subject), workspaceId, body.toInput()).toResponse()

  @PutMapping("/{dealId}")
  @Operation(
    summary =
      "Replace a deal's fields, not its stage; a null ownerId clears the owner " +
        "(Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_DEAL, or $BAD_REFERENCE"),
      ApiResponse(responseCode = "409", description = "customer_archived (only when the customer changes)"),
    ],
  )
  fun update(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable dealId: UUID,
    @RequestBody body: DealRequest,
  ): DealResponse = deals.update(UUID.fromString(jwt.subject), workspaceId, dealId, body.toInput()).toResponse()

  @PostMapping("/{dealId}/stage")
  @Operation(
    summary =
      "Move a deal to any stage (Owner, Admin, Sales or Support). Records one history row per real change; " +
        "moving to the current stage does nothing. WON and LOST set wonAt and lostAt, leaving them clears it.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Missing or unknown stage"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_DEAL),
    ],
  )
  fun changeStage(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable dealId: UUID,
    @RequestBody body: DealStageRequest,
  ): DealResponse = deals.changeStage(UUID.fromString(jwt.subject), workspaceId, dealId, body.stage).toResponse()

  @DeleteMapping("/{dealId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Archive a deal (soft delete, idempotent; Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "204", description = "Archived"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_DEAL),
    ],
  )
  fun archive(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable dealId: UUID,
  ) = deals.archive(UUID.fromString(jwt.subject), workspaceId, dealId)
}
