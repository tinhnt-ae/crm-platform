package com.crmplatform.workspace.api

import com.crmplatform.auth.api.ErrorResponse
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.domain.WorkspaceService
import com.crmplatform.workspace.domain.WorkspaceView
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.media.Content
import io.swagger.v3.oas.annotations.media.Schema
import io.swagger.v3.oas.annotations.responses.ApiResponse
import io.swagger.v3.oas.annotations.tags.Tag
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PatchMapping
import org.springframework.web.bind.annotation.PathVariable
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

/** Name rules (trim, 1-100 characters) are enforced in the domain, after trimming. */
data class WorkspaceNameRequest(
  val name: String? = null,
)

data class WorkspaceResponse(
  val id: UUID,
  val name: String,
  /** The caller's role in this workspace. Informational: the backend decides access. */
  val role: Role,
  val createdAt: Instant,
)

private fun WorkspaceView.toResponse() = WorkspaceResponse(id, name, role, createdAt)

private fun Jwt.userId(): UUID = UUID.fromString(subject)

@RestController
@RequestMapping("/api/workspaces")
@Tag(name = "Workspaces")
class WorkspaceController(
  private val workspaces: WorkspaceService,
) {
  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary = "Create a workspace; the caller becomes its Owner",
    responses = [
      ApiResponse(
        responseCode = "201",
        description = "Created",
        content = [Content(schema = Schema(implementation = WorkspaceResponse::class))],
      ),
      ApiResponse(
        responseCode = "400",
        description = "Invalid name",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun create(
    @AuthenticationPrincipal jwt: Jwt,
    @Valid @RequestBody req: WorkspaceNameRequest,
  ) = workspaces.create(jwt.userId(), req.name).toResponse()

  @GetMapping
  @Operation(summary = "Workspaces the caller belongs to, with the caller's role")
  fun list(
    @AuthenticationPrincipal jwt: Jwt,
  ) = workspaces.list(jwt.userId()).map { it.toResponse() }

  @GetMapping("/{id}")
  @Operation(
    summary = "A workspace the caller belongs to (any role)",
    responses = [
      ApiResponse(
        responseCode = "200",
        description = "OK",
        content = [Content(schema = Schema(implementation = WorkspaceResponse::class))],
      ),
      ApiResponse(
        responseCode = "400",
        description = "Malformed id",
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
  fun get(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable id: UUID,
  ) = workspaces.get(jwt.userId(), id).toResponse()

  @PatchMapping("/{id}")
  @Operation(
    summary = "Rename a workspace (Owner or Admin)",
    responses = [
      ApiResponse(
        responseCode = "200",
        description = "OK",
        content = [Content(schema = Schema(implementation = WorkspaceResponse::class))],
      ),
      ApiResponse(
        responseCode = "400",
        description = "Malformed id or invalid name",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = "Member whose role may not rename",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace or caller is not a member",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun rename(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable id: UUID,
    @Valid @RequestBody req: WorkspaceNameRequest,
  ) = workspaces.rename(jwt.userId(), id, req.name).toResponse()
}
