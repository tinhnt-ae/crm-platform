package com.crmplatform.auth.api.request

import com.fasterxml.jackson.annotation.JsonIgnore
import io.swagger.v3.oas.annotations.media.Schema
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class PasswordResetConfirmRequest(
  @field:NotBlank @field:Size(max = 200) val token: String,
  @field:Size(min = PASSWORD_MIN, max = PASSWORD_MAX) val newPassword: String,
) {
  @get:JsonIgnore
  @get:Schema(hidden = true)
  @get:AssertTrue(message = "password must be at most $PASSWORD_MAX bytes in UTF-8")
  val passwordWithinByteLimit: Boolean get() = newPassword.toByteArray(Charsets.UTF_8).size <= PASSWORD_MAX
}
