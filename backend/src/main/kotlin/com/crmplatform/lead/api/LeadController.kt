package com.crmplatform.lead.api

import com.crmplatform.lead.domain.Lead
import com.crmplatform.lead.domain.LeadFilter
import com.crmplatform.lead.domain.LeadInput
import com.crmplatform.lead.domain.LeadPage
import com.crmplatform.lead.domain.LeadService
import com.crmplatform.lead.domain.LeadSource
import com.crmplatform.lead.domain.LeadStatus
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

/** Rules (required name and source, lengths, email shape, owner membership) are enforced in the domain. */
data class LeadRequest(
  val name: String? = null,
  val email: String? = null,
  val phone: String? = null,
  val company: String? = null,
  val source: LeadSource? = null,
  val status: LeadStatus? = null,
  val ownerId: UUID? = null,
  val notes: String? = null,
)

data class LeadResponse(
  val id: UUID,
  val workspaceId: UUID,
  val name: String,
  val email: String?,
  val phone: String?,
  val company: String?,
  val source: LeadSource,
  val status: LeadStatus,
  val ownerId: UUID?,
  val ownerEmail: String?,
  val notes: String?,
  val createdAt: Instant,
  val updatedAt: Instant,
  val convertedAt: Instant?,
  val convertedCustomerId: UUID?,
  val convertedContactId: UUID?,
)

/** [customerId] null creates a new customer from the lead; otherwise the contact joins that customer. */
data class ConvertLeadRequest(
  val customerId: UUID? = null,
)

data class LeadStatusCounts(
  val new: Long,
  val contacted: Long,
  val qualified: Long,
  val lost: Long,
  val converted: Long,
  val all: Long,
)

data class LeadPageResponse(
  val items: List<LeadResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
  val counts: LeadStatusCounts,
)

private fun LeadRequest.toInput() = LeadInput(name, email, phone, company, source, status, ownerId, notes)

private fun Lead.toResponse() =
  LeadResponse(
    id,
    workspaceId,
    name,
    email,
    phone,
    company,
    source,
    status,
    ownerId,
    ownerEmail,
    notes,
    createdAt,
    updatedAt,
    convertedAt,
    convertedCustomerId,
    convertedContactId,
  )

private fun LeadPage.toResponse(): LeadPageResponse {
  fun count(status: LeadStatus) = counts[status] ?: 0L
  val statusCounts =
    LeadStatusCounts(
      count(LeadStatus.NEW),
      count(LeadStatus.CONTACTED),
      count(LeadStatus.QUALIFIED),
      count(LeadStatus.LOST),
      count(LeadStatus.CONVERTED),
      counts.values.sum(),
    )
  return LeadPageResponse(items.map { it.toResponse() }, page, size, total, statusCounts)
}

private const val UNAUTHORIZED = "Unauthorized"
private const val FORBIDDEN = "Caller's role may not write leads"
private const val NO_WORKSPACE = "Unknown workspace or caller is not a member"
private const val NO_LEAD = "Unknown workspace, caller is not a member, or no such lead in the workspace"

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/leads")
@Tag(name = "Leads")
class LeadController(
  private val leads: LeadService,
) {
  @GetMapping
  @Operation(
    summary =
      "List leads, sorted by name (any member). Filter by status, source, ownerId or unassigned, and search " +
        "name, company, email and phone. counts ignore the status filter.",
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
    @RequestParam(required = false) status: LeadStatus?,
    @RequestParam(required = false) source: LeadSource?,
    @RequestParam(required = false) ownerId: UUID?,
    @RequestParam(defaultValue = "false") unassigned: Boolean,
    @RequestParam(required = false) search: String?,
    @RequestParam(defaultValue = "0") page: Int,
    @RequestParam(defaultValue = "20") size: Int,
  ): LeadPageResponse {
    val actorId = UUID.fromString(jwt.subject)
    val filter = LeadFilter(status, source, ownerId, unassigned, search?.trim())
    return leads.list(actorId, workspaceId, filter, page, size).toResponse()
  }

  @GetMapping("/{leadId}")
  @Operation(
    summary = "One lead (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_LEAD),
    ],
  )
  fun get(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable leadId: UUID,
  ): LeadResponse = leads.get(UUID.fromString(jwt.subject), workspaceId, leadId).toResponse()

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary = "Create a lead; status defaults to NEW (Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "201", description = "Created"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "Unknown workspace, non-member, or owner not a member"),
    ],
  )
  fun create(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestBody body: LeadRequest,
  ): LeadResponse = leads.create(UUID.fromString(jwt.subject), workspaceId, body.toInput()).toResponse()

  @PutMapping("/{leadId}")
  @Operation(
    summary = "Replace a lead's fields; a null ownerId clears the owner (Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_LEAD, or a new owner who is not a member"),
    ],
  )
  fun update(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable leadId: UUID,
    @RequestBody body: LeadRequest,
  ): LeadResponse {
    val actorId = UUID.fromString(jwt.subject)
    return leads.update(actorId, workspaceId, leadId, body.toInput()).toResponse()
  }

  @PostMapping("/{leadId}/convert")
  @Operation(
    summary =
      "Convert an open lead: creates a contact on customerId, or on a new customer built from the lead when " +
        "customerId is omitted (Owner, Admin, Sales or Support). The lead becomes CONVERTED and read-only.",
    responses = [
      ApiResponse(responseCode = "200", description = "Converted; the lead carries the customer and contact ids"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_LEAD, or customer not found in the workspace"),
      ApiResponse(
        responseCode = "409",
        description = "lead_already_converted, lead_lost, customer_archived or customer_limit_reached",
      ),
    ],
  )
  fun convert(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable leadId: UUID,
    @RequestBody(required = false) body: ConvertLeadRequest?,
  ): LeadResponse = leads.convert(UUID.fromString(jwt.subject), workspaceId, leadId, body?.customerId).toResponse()

  @DeleteMapping("/{leadId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Archive a lead (soft delete, idempotent; Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "204", description = "Archived"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_LEAD),
    ],
  )
  fun archive(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable leadId: UUID,
  ) = leads.archive(UUID.fromString(jwt.subject), workspaceId, leadId)
}
