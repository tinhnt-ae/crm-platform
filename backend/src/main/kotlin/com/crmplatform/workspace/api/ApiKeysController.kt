package com.crmplatform.workspace.api

import com.crmplatform.common.api.response.ErrorResponse
import com.crmplatform.workspace.api.mapper.toResponse
import com.crmplatform.workspace.api.request.CreateApiKeyRequest
import com.crmplatform.workspace.api.response.ApiKeyResponse
import com.crmplatform.workspace.api.response.CreatedApiKeyResponse
import com.crmplatform.workspace.domain.ApiKeyService
import com.crmplatform.workspace.domain.Role
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.media.ArraySchema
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
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.util.UUID

private const val UNAUTHORIZED = "Unauthorized, or called with an API key (keys may not manage keys)"
private const val FORBIDDEN = "Caller is not Owner or Admin"
private const val NO_WORKSPACE = "Unknown workspace or caller is not a member"

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/api-keys")
@Tag(name = "API keys")
class ApiKeysController(
  private val keys: ApiKeyService,
) {
  @GetMapping
  @Operation(
    summary = "Integration keys of the workspace, newest first, revoked ones included (Owner, Admin). No secrets.",
    responses = [
      ApiResponse(
        responseCode = "200",
        description = "OK",
        content = [Content(array = ArraySchema(schema = Schema(implementation = ApiKeyResponse::class)))],
      ),
      ApiResponse(
        responseCode = "401",
        description = UNAUTHORIZED,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = FORBIDDEN,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = NO_WORKSPACE,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun list(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
  ): List<ApiKeyResponse> = keys.list(UUID.fromString(jwt.subject), workspaceId).map { it.toResponse() }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary =
      "Create a key acting with role SALES, SUPPORT or VIEWER (Owner, Admin). The full secret (`key`) is " +
        "returned only in this response; send it as the X-Api-Key header.",
    responses = [
      ApiResponse(
        responseCode = "201",
        description = "Created",
        content = [Content(schema = Schema(implementation = CreatedApiKeyResponse::class))],
      ),
      ApiResponse(
        responseCode = "400",
        description = "Missing or too long name, or a role other than SALES, SUPPORT or VIEWER",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = UNAUTHORIZED,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = FORBIDDEN,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = NO_WORKSPACE,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun create(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @RequestBody req: CreateApiKeyRequest,
  ): CreatedApiKeyResponse {
    val role = Role.entries.firstOrNull { it.name == req.role }
    return keys.create(UUID.fromString(jwt.subject), workspaceId, req.name, role).toResponse()
  }

  @DeleteMapping("/{keyId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Revoke a key (Owner, Admin). It stops working at once. Revoking a revoked key changes nothing.",
    responses = [
      ApiResponse(responseCode = "204", description = "Revoked"),
      ApiResponse(
        responseCode = "401",
        description = UNAUTHORIZED,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = FORBIDDEN,
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace, caller is not a member, or no such key in the workspace",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun revoke(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable keyId: UUID,
  ) = keys.revoke(UUID.fromString(jwt.subject), workspaceId, keyId)
}
