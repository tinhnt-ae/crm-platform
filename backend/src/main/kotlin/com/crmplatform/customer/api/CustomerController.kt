package com.crmplatform.customer.api

import com.crmplatform.common.api.response.ErrorResponse
import com.crmplatform.customer.api.mapper.toInput
import com.crmplatform.customer.api.mapper.toResponse
import com.crmplatform.customer.api.request.CustomerRequest
import com.crmplatform.customer.api.response.CustomerPageResponse
import com.crmplatform.customer.api.response.CustomerResponse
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
import java.util.UUID

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/customers")
@Tag(name = "Customers")
class CustomerController(
  private val customers: CustomerService,
) {
  @GetMapping
  @Operation(
    summary =
      "List customers, sorted by name (any member). Defaults to ACTIVE customers. `q` (at most 100 characters) " +
        "keeps those whose name, email, phone or company contains it, ignoring case.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(
        responseCode = "400",
        description = "Malformed id, invalid paging or status, or q too long",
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
    @RequestParam(required = false) q: String?,
  ): CustomerPageResponse {
    val actorId = UUID.fromString(jwt.subject)
    return customers.list(actorId, workspaceId, status, page, size, q).toResponse()
  }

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
