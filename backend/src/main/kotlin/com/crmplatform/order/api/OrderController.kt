package com.crmplatform.order.api

import com.crmplatform.common.api.response.ErrorResponse
import com.crmplatform.idempotency.api.IDEMPOTENCY_KEY
import com.crmplatform.idempotency.api.IDEMPOTENCY_KEY_DOC
import com.crmplatform.idempotency.api.IDEMPOTENCY_REPLAYED
import com.crmplatform.idempotency.api.IDEMPOTENCY_REPLAYED_DOC
import com.crmplatform.idempotency.api.IDEMPOTENCY_REUSED_DOC
import com.crmplatform.idempotency.api.IdempotentCreates
import com.crmplatform.idempotency.domain.CreateOperation
import com.crmplatform.idempotency.domain.IdempotentCreate
import com.crmplatform.order.api.mapper.toInput
import com.crmplatform.order.api.mapper.toResponse
import com.crmplatform.order.api.request.OrderRequest
import com.crmplatform.order.api.request.OrderStatusRequest
import com.crmplatform.order.api.response.OrderPageResponse
import com.crmplatform.order.api.response.OrderResponse
import com.crmplatform.order.api.response.OrderSummaryResponse
import com.crmplatform.order.domain.OrderFilter
import com.crmplatform.order.domain.OrderService
import com.crmplatform.order.domain.OrderStatus
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.Parameter
import io.swagger.v3.oas.annotations.headers.Header
import io.swagger.v3.oas.annotations.media.Content
import io.swagger.v3.oas.annotations.media.Schema
import io.swagger.v3.oas.annotations.responses.ApiResponse
import io.swagger.v3.oas.annotations.tags.Tag
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.PutMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestHeader
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.RequestParam
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

private const val UNAUTHORIZED = "Unauthorized"

private const val FORBIDDEN = "Caller's role may not write orders (Owner, Admin and Sales may)"

private const val NO_WORKSPACE = "Unknown workspace or caller is not a member"

private const val NO_ORDER = "Unknown workspace, caller is not a member, or no such order in the workspace"

private const val BAD_REFERENCE = "customer_not_found or deal_not_found"

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/orders")
@Tag(name = "Orders")
class OrderController(
  private val orders: OrderService,
  private val creates: IdempotentCreates,
) {
  @GetMapping
  @Operation(
    summary =
      "List orders, newest first (any member). Filter by status, customerId, externalRef (exact match) and " +
        "search (digits of the order number). counts ignore the status filter.",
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
    @RequestParam(required = false) status: OrderStatus?,
    @RequestParam(required = false) customerId: UUID?,
    @RequestParam(required = false) search: String?,
    @RequestParam(required = false) externalRef: String?,
    @RequestParam(defaultValue = "0") page: Int,
    @RequestParam(defaultValue = "20") size: Int,
  ): OrderPageResponse {
    val filter = OrderFilter(status, customerId, search?.trim(), externalRef?.trim())
    return orders.list(UUID.fromString(jwt.subject), workspaceId, filter, page, size).toResponse()
  }

  @GetMapping("/summary")
  @Operation(
    summary =
      "Figures for the list header (any member): the total of DRAFT orders, the total of orders paid this " +
        "(UTC) month, and the orders fulfilled this month",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_WORKSPACE),
    ],
  )
  fun summary(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
  ): OrderSummaryResponse = orders.summary(UUID.fromString(jwt.subject), workspaceId).toResponse()

  @GetMapping("/{orderId}")
  @Operation(
    summary = "One order with its items (any member)",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "404", description = NO_ORDER),
    ],
  )
  fun get(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable orderId: UUID,
  ): OrderResponse = orders.get(UUID.fromString(jwt.subject), workspaceId, orderId).toResponse()

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary =
      "Create a DRAFT order with 1 to 100 items (Owner, Admin or Sales). The number and all totals are computed " +
        "by the server; a status or total in the body is ignored. With dealId the deal must be WON, the " +
        "customer comes from it, and the deal may have only one live order. externalRef (at most 200 characters) is " +
        "the client's own reference and is only set here.",
    responses = [
      ApiResponse(
        responseCode = "201",
        description = "Created, or the first record again when the Idempotency-Key was already used",
        headers = [
          Header(
            name = IDEMPOTENCY_REPLAYED,
            description = IDEMPOTENCY_REPLAYED_DOC,
            schema = Schema(type = "boolean"),
          ),
        ],
      ),
      ApiResponse(responseCode = "400", description = "Invalid body, or customerId differs from the deal's"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_WORKSPACE, or $BAD_REFERENCE"),
      ApiResponse(responseCode = "409", description = "customer_archived, deal_not_won or order_exists_for_deal"),
      ApiResponse(
        responseCode = "422",
        description = IDEMPOTENCY_REUSED_DOC,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun create(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @Parameter(description = IDEMPOTENCY_KEY_DOC)
    @RequestHeader(IDEMPOTENCY_KEY, required = false) idempotencyKey: String?,
    @RequestBody body: OrderRequest,
  ): ResponseEntity<OrderResponse> {
    val actorId = UUID.fromString(jwt.subject)
    val request =
      IdempotentCreate(
        CreateOperation.ORDER,
        payload = body,
        authorize = { orders.requireWriter(actorId, workspaceId) },
        create = { orders.create(actorId, workspaceId, body.toInput()) },
        idOf = { it.id },
        load = { orders.get(actorId, workspaceId, it) },
      )
    return creates.respond(workspaceId, idempotencyKey, request) { it.toResponse() }
  }

  @PutMapping("/{orderId}")
  @Operation(
    summary =
      "Replace the customer, notes and the whole item list of a DRAFT order (Owner, Admin or Sales). Not the " +
        "status, the deal link or externalRef, which are ignored.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Invalid body"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = "$NO_ORDER, or customer_not_found"),
      ApiResponse(responseCode = "409", description = "order_not_editable, or customer_archived when it changes"),
    ],
  )
  fun update(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable orderId: UUID,
    @RequestBody body: OrderRequest,
  ): OrderResponse = orders.update(UUID.fromString(jwt.subject), workspaceId, orderId, body.toInput()).toResponse()

  @PostMapping("/{orderId}/status")
  @Operation(
    summary =
      "Move an order: DRAFT to PAID or CANCELLED, PAID to FULFILLED or CANCELLED (Owner, Admin or Sales). " +
        "Moving to the current status does nothing.",
    responses = [
      ApiResponse(responseCode = "200", description = "OK"),
      ApiResponse(responseCode = "400", description = "Missing or unknown status"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_ORDER),
      ApiResponse(responseCode = "409", description = "order_invalid_transition"),
    ],
  )
  fun changeStatus(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable orderId: UUID,
    @RequestBody body: OrderStatusRequest,
  ): OrderResponse {
    val actorId = UUID.fromString(jwt.subject)
    return orders.changeStatus(actorId, workspaceId, orderId, body.status).toResponse()
  }

  @DeleteMapping("/{orderId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Archive a DRAFT order (soft delete, idempotent; Owner, Admin or Sales). Cancel a started order.",
    responses = [
      ApiResponse(responseCode = "204", description = "Archived"),
      ApiResponse(responseCode = "401", description = UNAUTHORIZED),
      ApiResponse(responseCode = "403", description = FORBIDDEN),
      ApiResponse(responseCode = "404", description = NO_ORDER),
      ApiResponse(responseCode = "409", description = "order_not_archivable"),
    ],
  )
  fun archive(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable orderId: UUID,
  ) = orders.archive(UUID.fromString(jwt.subject), workspaceId, orderId)
}
