package com.crmplatform.customer.api

import com.crmplatform.auth.api.ErrorResponse
import com.crmplatform.customer.domain.Customer
import com.crmplatform.customer.domain.CustomerInput
import com.crmplatform.customer.domain.CustomerPage
import com.crmplatform.customer.domain.CustomerService
import com.crmplatform.customer.domain.CustomerStatus
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.media.Content
import io.swagger.v3.oas.annotations.media.Schema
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

/** Rules (required name, lengths, email shape) are enforced in the domain, after authorization. */
data class CustomerRequest(
  val name: String? = null,
  val email: String? = null,
  val phone: String? = null,
  val company: String? = null,
  val notes: String? = null,
)

data class CustomerResponse(
  val id: UUID,
  val workspaceId: UUID,
  val name: String,
  val email: String?,
  val phone: String?,
  val company: String?,
  val notes: String?,
  val status: CustomerStatus,
  val createdAt: Instant,
  val updatedAt: Instant,
)

data class CustomerPageResponse(
  val items: List<CustomerResponse>,
  val page: Int,
  val size: Int,
  val total: Long,
)

private fun CustomerRequest.toInput() = CustomerInput(name, email, phone, company, notes)

private fun Customer.toResponse() =
  CustomerResponse(
    id,
    workspaceId,
    name,
    email,
    phone,
    company,
    notes,
    status,
    createdAt,
    updatedAt,
  )

private fun CustomerPage.toResponse() = CustomerPageResponse(items.map { it.toResponse() }, page, size, total)

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/customers")
@Tag(name = "Customers")
class CustomerController(
  private val customers: CustomerService,
) {
  @GetMapping
  @Operation(
    summary = "List customers, sorted by name (any member). Defaults to ACTIVE customers.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(
        responseCode = "400",
        description = "Malformed id or invalid paging or status",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace or caller is not a member",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun list(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestParam(defaultValue = "ACTIVE") status: CustomerStatus,
    @RequestParam(defaultValue = "0") page: Int,
    @RequestParam(defaultValue = "20") size: Int,
  ): CustomerPageResponse = customers.list(UUID.fromString(jwt.subject), workspaceId, status, page, size).toResponse()

  @GetMapping("/{customerId}")
  @Operation(
    summary = "One customer (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace, caller is not a member, or no such customer in the workspace",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun get(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable customerId: UUID,
  ): CustomerResponse = customers.get(UUID.fromString(jwt.subject), workspaceId, customerId).toResponse()

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary = "Create a customer (Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "201", description = "Created"),
      ApiResponse(
        responseCode = "400",
        description = "Invalid body",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = "Caller's role may not write customers",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace or caller is not a member",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "409",
        description = "The workspace is at its active-customer limit (code customer_limit_reached)",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun create(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestBody body: CustomerRequest,
  ): CustomerResponse = customers.create(UUID.fromString(jwt.subject), workspaceId, body.toInput()).toResponse()

  @PutMapping("/{customerId}")
  @Operation(
    summary = "Replace a customer's fields (Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(
        responseCode = "400",
        description = "Invalid body",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = "Caller's role may not write customers",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace, caller is not a member, or no such customer in the workspace",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun update(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable customerId: UUID,
    @RequestBody body: CustomerRequest,
  ): CustomerResponse {
    val actorId = UUID.fromString(jwt.subject)
    return customers.update(actorId, workspaceId, customerId, body.toInput()).toResponse()
  }

  @DeleteMapping("/{customerId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Archive a customer (soft delete, idempotent; Owner, Admin, Sales or Support)",
    responses = [
      ApiResponse(responseCode = "204", description = "Archived"),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = "Caller's role may not write customers",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace, caller is not a member, or no such customer in the workspace",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun archive(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable customerId: UUID,
  ) = customers.archive(UUID.fromString(jwt.subject), workspaceId, customerId)
}
