package com.crmplatform.support.api

import com.crmplatform.support.api.mapper.toInput
import com.crmplatform.support.api.mapper.toResponse
import com.crmplatform.support.api.request.TicketMessageRequest
import com.crmplatform.support.api.request.TicketRequest
import com.crmplatform.support.api.request.TicketStatusRequest
import com.crmplatform.support.api.response.TicketMessageResponse
import com.crmplatform.support.api.response.TicketPageResponse
import com.crmplatform.support.api.response.TicketResponse
import com.crmplatform.support.domain.TicketFilter
import com.crmplatform.support.domain.TicketPriority
import com.crmplatform.support.domain.TicketService
import com.crmplatform.support.domain.TicketStatus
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
import java.util.UUID

private const val UNAUTHORIZED = "Unauthorized"

private const val FORBIDDEN = "Caller's role may not write tickets"

private const val NO_WORKSPACE = "Unknown workspace or caller is not a member"

private const val NO_TICKET = "Unknown workspace, caller is not a member, or no such ticket in the workspace"

private const val BAD_REFERENCE =
  "customer_not_found, contact_not_found (missing, archived or of another customer) or assignee_not_found"

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/tickets")
@Tag(name = "Tickets")
class TicketController(
  private val tickets: TicketService,
) {
  @GetMapping
  @Operation(
    summary =
      "List tickets, most recently updated first (any member). Filter by status, priority, assigneeId, " +
        "unassigned, customerId and subject search. counts ignore the status filter.",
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
    @RequestParam(required = false) status: TicketStatus?,
    @RequestParam(required = false) priority: TicketPriority?,
    @RequestParam(required = false) assigneeId: UUID?,
    @RequestParam(defaultValue = "false") unassigned: Boolean,
    @RequestParam(required = false) customerId: UUID?,
    @RequestParam(required = false) search: String?,
    @RequestParam(defaultValue = "0") page: Int,
    @RequestParam(defaultValue = "20") size: Int,
  ): TicketPageResponse {
    val filter = TicketFilter(status, priority, assigneeId, unassigned, customerId, search?.trim())
    return tickets.list(UUID.fromString(jwt.subject), workspaceId, filter, page, size).toResponse()
  }

  @GetMapping("/{ticketId}")
  @Operation(
    summary = "One ticket (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_TICKET),
    ],
  )
  fun get(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable ticketId: UUID,
  ): TicketResponse = tickets.get(UUID.fromString(jwt.subject), workspaceId, ticketId).toResponse()

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary =
      "Create a ticket in OPEN (Owner, Admin, Sales or Support). A status in the body is ignored; " +
        "priority defaults to MEDIUM.",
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
    @RequestBody body: TicketRequest,
  ): TicketResponse = tickets.create(UUID.fromString(jwt.subject), workspaceId, body.toInput()).toResponse()

  @PutMapping("/{ticketId}")
  @Operation(
    summary =
      "Replace a ticket's fields, not its status; a null assigneeId clears the assignee " +
        "(Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_TICKET, or $BAD_REFERENCE"),
      ApiResponse(responseCode = "409", description = "customer_archived (only when the customer changes)"),
    ],
  )
  fun update(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable ticketId: UUID,
    @RequestBody body: TicketRequest,
  ): TicketResponse = tickets.update(UUID.fromString(jwt.subject), workspaceId, ticketId, body.toInput()).toResponse()

  @PostMapping("/{ticketId}/status")
  @Operation(
    summary =
      "Move a ticket to any status (Owner, Admin, Sales or Support). Moving to the current status does " +
        "nothing. RESOLVED sets resolvedAt, CLOSED sets closedAt, open statuses clear both.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Missing or unknown status"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_TICKET),
    ],
  )
  fun changeStatus(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable ticketId: UUID,
    @RequestBody body: TicketStatusRequest,
  ): TicketResponse {
    val actorId = UUID.fromString(jwt.subject)
    return tickets.changeStatus(actorId, workspaceId, ticketId, body.status).toResponse()
  }

  @GetMapping("/{ticketId}/messages")
  @Operation(
    summary = "Messages of a ticket, oldest first (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_TICKET),
    ],
  )
  fun messages(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable ticketId: UUID,
  ): List<TicketMessageResponse> {
    val actorId = UUID.fromString(jwt.subject)
    return tickets.messages(actorId, workspaceId, ticketId).map { it.toResponse() }
  }

  @PostMapping("/{ticketId}/messages")
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary =
      "Add a message to a ticket as the caller (Owner, Admin, Sales or Support). Messages cannot be " +
        "edited or deleted, and not added to a closed ticket.",
    responses = [
      ApiResponse(responseCode = "201", description = "Created"),
      ApiResponse(responseCode = "400", description = "Missing or too long body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_TICKET),
      ApiResponse(responseCode = "409", description = "ticket_closed"),
    ],
  )
  fun addMessage(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable ticketId: UUID,
    @RequestBody body: TicketMessageRequest,
  ): TicketMessageResponse {
    val actorId = UUID.fromString(jwt.subject)
    return tickets.addMessage(actorId, workspaceId, ticketId, body.body).toResponse()
  }

  @DeleteMapping("/{ticketId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Archive a ticket (soft delete, idempotent; Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "204", description = "Archived"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_TICKET),
    ],
  )
  fun archive(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable ticketId: UUID,
  ) = tickets.archive(UUID.fromString(jwt.subject), workspaceId, ticketId)
}
