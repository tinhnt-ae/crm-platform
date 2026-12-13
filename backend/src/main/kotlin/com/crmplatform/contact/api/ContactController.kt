package com.crmplatform.contact.api

import com.crmplatform.contact.domain.Contact
import com.crmplatform.contact.domain.ContactInput
import com.crmplatform.contact.domain.ContactPage
import com.crmplatform.contact.domain.ContactService
import com.crmplatform.contact.domain.ContactStatus
import com.crmplatform.contact.domain.ContactStatusFilter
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

/** Rules (required name and customer, lengths, email shape) are enforced in the domain, after authorization. */
data class ContactRequest(
  val customerId: UUID? = null,
  val name: String? = null,
  val email: String? = null,
  val phone: String? = null,
  val jobTitle: String? = null,
  val notes: String? = null,
)

data class ContactResponse(
  val id: UUID,
  val workspaceId: UUID,
  val customerId: UUID,
  val name: String,
  val email: String?,
  val phone: String?,
  val jobTitle: String?,
  val notes: String?,
  val status: ContactStatus,
  val createdAt: Instant,
  val updatedAt: Instant,
)

data class ContactPageResponse(
  val items: List<ContactResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
)

private fun ContactRequest.toInput() = ContactInput(customerId, name, email, phone, jobTitle, notes)

private fun Contact.toResponse() =
  ContactResponse(id, workspaceId, customerId, name, email, phone, jobTitle, notes, status, createdAt, updatedAt)

private fun ContactPage.toResponse() = ContactPageResponse(items.map { it.toResponse() }, page, size, total)

private const val UNAUTHORIZED = "Unauthorized"
private const val FORBIDDEN = "Caller's role may not write contacts"
private const val NO_WORKSPACE = "Unknown workspace or caller is not a member"
private const val NO_CONTACT = "Unknown workspace, caller is not a member, or no such contact in the workspace"

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/contacts")
@Tag(name = "Contacts")
class ContactController(
  private val contacts: ContactService,
) {
  @GetMapping
  @Operation(
    summary = "List contacts, sorted by name (any member). Defaults to ACTIVE contacts; filter by customerId.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Malformed id or invalid paging or status"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_WORKSPACE),
    ],
  )
  fun list(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestParam(defaultValue = "ACTIVE") status: ContactStatusFilter,
    @RequestParam(required = false) customerId: UUID?,
    @RequestParam(defaultValue = "0") page: Int,
    @RequestParam(defaultValue = "20") size: Int,
  ): ContactPageResponse {
    val actorId = UUID.fromString(jwt.subject)
    return contacts.list(actorId, workspaceId, status, customerId, page, size).toResponse()
  }

  @GetMapping("/{contactId}")
  @Operation(
    summary = "One contact (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_CONTACT),
    ],
  )
  fun get(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable contactId: UUID,
  ): ContactResponse = contacts.get(UUID.fromString(jwt.subject), workspaceId, contactId).toResponse()

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary = "Create a contact under an active customer (Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "201", description = "Created"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "Unknown workspace, non-member, or no such customer"),
      ApiResponse(responseCode = "409", description = "The customer is archived (code customer_archived)"),
    ],
  )
  fun create(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestBody body: ContactRequest,
  ): ContactResponse = contacts.create(UUID.fromString(jwt.subject), workspaceId, body.toInput()).toResponse()

  @PutMapping("/{contactId}")
  @Operation(
    summary = "Replace a contact's fields; re-assigning needs an active customer (Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_CONTACT, or customer not in the workspace"),
      ApiResponse(responseCode = "409", description = "The new customer is archived (code customer_archived)"),
    ],
  )
  fun update(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable contactId: UUID,
    @RequestBody body: ContactRequest,
  ): ContactResponse {
    val actorId = UUID.fromString(jwt.subject)
    return contacts.update(actorId, workspaceId, contactId, body.toInput()).toResponse()
  }

  @DeleteMapping("/{contactId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Archive a contact (soft delete, idempotent; Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "204", description = "Archived"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_CONTACT),
    ],
  )
  fun archive(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable contactId: UUID,
  ) = contacts.archive(UUID.fromString(jwt.subject), workspaceId, contactId)
}
