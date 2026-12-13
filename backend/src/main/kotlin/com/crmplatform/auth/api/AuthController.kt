package com.crmplatform.auth.api

import com.crmplatform.auth.domain.AuthService
import com.crmplatform.auth.domain.ClientAddress
import com.crmplatform.auth.domain.TokenPair
import com.fasterxml.jackson.annotation.JsonIgnore
import io.swagger.v3.oas.annotations.Operation
import io.swagger.v3.oas.annotations.media.Schema
import io.swagger.v3.oas.annotations.tags.Tag
import jakarta.servlet.http.HttpServletRequest
import jakarta.validation.Valid
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size
import org.springframework.http.HttpStatus
import org.springframework.http.ResponseEntity
import org.springframework.security.core.annotation.AuthenticationPrincipal
import org.springframework.security.oauth2.jwt.Jwt
import org.springframework.web.bind.annotation.GetMapping
import org.springframework.web.bind.annotation.PostMapping
import org.springframework.web.bind.annotation.RequestBody
import org.springframework.web.bind.annotation.RequestMapping
import org.springframework.web.bind.annotation.ResponseStatus
import org.springframework.web.bind.annotation.RestController
import java.time.Instant
import java.util.UUID

private const val PASSWORD_MIN = 12
private const val PASSWORD_MAX = 72 // bcrypt ignores bytes beyond 72

data class RegisterRequest(
  @field:NotBlank @field:Email @field:Size(max = 254) val email: String,
  @field:Size(min = PASSWORD_MIN, max = PASSWORD_MAX) val password: String,
) {
  @get:JsonIgnore
  @get:Schema(hidden = true)
  @get:AssertTrue(message = "password must be at most $PASSWORD_MAX bytes in UTF-8")
  val passwordWithinByteLimit: Boolean get() = password.toByteArray(Charsets.UTF_8).size <= PASSWORD_MAX
}

data class LoginRequest(
  @field:NotBlank @field:Size(max = 254) val email: String,
  @field:NotBlank @field:Size(max = PASSWORD_MAX) val password: String,
)

data class RefreshRequest(
  @field:NotBlank @field:Size(max = 200) val refreshToken: String,
)

data class PasswordResetRequest(
  @field:NotBlank @field:Email @field:Size(max = 254) val email: String,
)

data class PasswordResetConfirmRequest(
  @field:NotBlank @field:Size(max = 200) val token: String,
  @field:Size(min = PASSWORD_MIN, max = PASSWORD_MAX) val newPassword: String,
) {
  @get:JsonIgnore
  @get:Schema(hidden = true)
  @get:AssertTrue(message = "password must be at most $PASSWORD_MAX bytes in UTF-8")
  val passwordWithinByteLimit: Boolean get() = newPassword.toByteArray(Charsets.UTF_8).size <= PASSWORD_MAX
}

data class UserResponse(
  val id: UUID,
  val email: String,
)

data class TokenResponse(
  val accessToken: String,
  val accessTokenExpiresAt: Instant,
  val refreshToken: String,
  val tokenType: String = "Bearer",
)

private fun TokenPair.toResponse() = TokenResponse(accessToken, accessTokenExpiresAt, refreshToken)

@RestController
@RequestMapping("/api/auth")
@Tag(name = "Authentication")
class AuthController(
  private val auth: AuthService,
) {
  @PostMapping("/register")
  @ResponseStatus(HttpStatus.CREATED)
  @Operation(summary = "Register a new user with email and password")
  fun register(
    @Valid @RequestBody req: RegisterRequest,
  ): UserResponse = auth.register(req.email, req.password).let { UserResponse(it.id, it.email) }

  @PostMapping("/login")
  @Operation(summary = "Exchange credentials for an access token and a refresh token")
  fun login(
    @Valid @RequestBody req: LoginRequest,
    http: HttpServletRequest,
  ): TokenResponse = auth.login(req.email, req.password, ClientAddress.key(http.remoteAddr)).toResponse()

  @PostMapping("/refresh")
  @Operation(summary = "Rotate the refresh token and get a new access token")
  fun refresh(
    @Valid @RequestBody req: RefreshRequest,
  ): TokenResponse = auth.refresh(req.refreshToken).toResponse()

  @PostMapping("/logout")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(summary = "Revoke the refresh token and its rotation family")
  fun logout(
    @Valid @RequestBody req: RefreshRequest,
  ) = auth.logout(req.refreshToken)

  @PostMapping("/password-reset/request")
  @Operation(summary = "Request a password reset link; always responds 202 to avoid revealing accounts")
  fun requestReset(
    @Valid @RequestBody req: PasswordResetRequest,
    http: HttpServletRequest,
  ): ResponseEntity<Void> {
    auth.requestPasswordReset(req.email, ClientAddress.key(http.remoteAddr))
    return ResponseEntity.accepted().build()
  }

  @PostMapping("/password-reset/confirm")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  @Operation(summary = "Set a new password using a reset token")
  fun confirmReset(
    @Valid @RequestBody req: PasswordResetConfirmRequest,
  ) = auth.resetPassword(req.token, req.newPassword)
}

@RestController
@RequestMapping("/api/me")
@Tag(name = "Authentication")
class MeController(
  private val auth: AuthService,
) {
  @GetMapping
  @Operation(summary = "Current authenticated user")
  fun me(
    @AuthenticationPrincipal jwt: Jwt,
  ): ResponseEntity<UserResponse> =
    auth
      .currentUser(UUID.fromString(jwt.subject))
      ?.let { ResponseEntity.ok(UserResponse(it.id, it.email)) }
      ?: ResponseEntity.status(HttpStatus.UNAUTHORIZED).build()
}
