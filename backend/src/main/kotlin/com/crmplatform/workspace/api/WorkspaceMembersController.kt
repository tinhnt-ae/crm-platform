package com.crmplatform.workspace.api

import com.crmplatform.auth.api.ErrorResponse
import com.crmplatform.workspace.domain.MemberEntry
import com.crmplatform.workspace.domain.MemberService
import com.crmplatform.workspace.domain.Role
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.media.ArraySchema
import io.swagger.v3.oas.annotations.media.Content
import io.swagger.v3.oas.annotations.media.Schema
import io.swagger.v3.oas.annotations.responses.ApiResponse
import io.swagger.v3.oas.annotations.tags.Tag
import jakarta.validation.Valid
import org.springframework.http.HttpStatus
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.DeleteMapping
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

/** Email and role rules are enforced in the domain, after authorization, so outsiders learn nothing. */
data class AddMemberRequest(
  val email: String? = null,
  /** Read as text so an unknown value is rejected by the domain after authorization, not by Jackson before it. */
  @field:Schema(implementation = Role::class, nullable = true)
  val role: String? = null,
)

data class ChangeRoleRequest(
  @field:Schema(implementation = Role::class, nullable = true)
  val role: String? = null,
)

private fun String?.toRole(): Role? = Role.entries.firstOrNull { it.name == this }

data class MemberPermissionsResponse(
  val canChangeRole: Boolean,
  val canRemove: Boolean,
  /** Roles the caller may give this member. Empty when the caller may not change them. */
  val assignableRoles: List<Role>,
)

data class MemberResponse(
  val userId: UUID,
  val email: String,
  val role: Role,
  val joinedAt: Instant,
  /** What the caller may do with this row. The backend still enforces every action. */
  val permissions: MemberPermissionsResponse,
)

private fun MemberEntry.toResponse() =
  MemberResponse(
    userId,
    email,
    role,
    joinedAt,
    MemberPermissionsResponse(permissions.canChangeRole, permissions.canRemove, permissions.assignableRoles),
  )

@RestController
@RequestMapping("/api/workspaces/{workspaceId}/members")
@Tag(name = "Workspace members")
class WorkspaceMembersController(
  private val members: MemberService,
) {
  @GetMapping
  @Operation(
    summary = "Members of a workspace, with what the caller may do with each (any member)",
    responses = [
      ApiResponse(
        responseCode = "200",
        description = "OK",
        content = [Content(array = ArraySchema(schema = Schema(implementation = MemberResponse::class)))],
      ),
      ApiResponse(
        responseCode = "400",
        description = "Malformed id or invalid body",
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
  ) = members.list(UUID.fromString(jwt.subject), workspaceId).map { it.toResponse() }

  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(
    summary = "Add an existing user by email (Owner may grant any role, Admin Sales, Support or Viewer)",
    responses = [
      ApiResponse(
        responseCode = "201",
        description = "Created",
        content = [Content(schema = Schema(implementation = MemberResponse::class))],
      ),
      ApiResponse(
        responseCode = "400",
        description = "Malformed id or invalid body",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = "Caller may not grant that role",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace, caller is not a member, or no enabled user with that email (user_not_found)",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "409",
        description = "Already a member (code already_member)",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun add(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @Valid @RequestBody req: AddMemberRequest,
  ) = members.add(UUID.fromString(jwt.subject), workspaceId, req.email, req.role.toRole()).toResponse()

  @PatchMapping("/{userId}")
  @Operation(
    summary = "Change a member's role",
    responses = [
      ApiResponse(
        responseCode = "200",
        description = "OK",
        content = [Content(schema = Schema(implementation = MemberResponse::class))],
      ),
      ApiResponse(
        responseCode = "400",
        description = "Malformed id or invalid body",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = "Caller may not change that member or grant that role",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace, not a member, or no such member",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "409",
        description = "Would leave no Owner (code last_owner)",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun changeRole(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable userId: UUID,
    @Valid @RequestBody req: ChangeRoleRequest,
  ) = members.changeRole(UUID.fromString(jwt.subject), workspaceId, userId, req.role.toRole()).toResponse()

  @DeleteMapping("/{userId}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(
    summary = "Remove a member; your own id means leaving, which every role may do",
    responses = [
      ApiResponse(responseCode = "204", description = "Removed"),
      ApiResponse(
        responseCode = "400",
        description = "Malformed id or invalid body",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "401",
        description = "Unauthorized",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "403",
        description = "Caller may not remove that member",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "404",
        description = "Unknown workspace, not a member, or no such member",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
      ApiResponse(
        responseCode = "409",
        description = "Would leave no Owner (code last_owner)",
        content = [Content(schema = Schema(implementation = ErrorResponse::class))],
      ),
    ],
  )
  fun remove(
    @AuthenticationPrincipal jwt: Jwt,
    @PathVariable workspaceId: UUID,
    @PathVariable userId: UUID,
  ) = members.remove(UUID.fromString(jwt.subject), workspaceId, userId)
}
