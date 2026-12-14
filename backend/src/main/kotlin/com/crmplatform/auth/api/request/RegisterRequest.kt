package com.crmplatform.auth.api.request

import com.fasterxml.jackson.annotation.JsonIgnore
import io.swagger.v3.oas.annotations.media.Schema
import jakarta.validation.constraints.AssertTrue
import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class RegisterRequest(
  @field:NotBlank @field:Email @field:Size(max = 254) val email: String,
  @field:Size(min = PASSWORD_MIN, max = PASSWORD_MAX) val password: String,
) {
  @get:JsonIgnore
  @get:Schema(hidden = true)
  @get:AssertTrue(message = "password must be at most $PASSWORD_MAX bytes in UTF-8")
  val passwordWithinByteLimit: Boolean get() = password.toByteArray(Charsets.UTF_8).size <= PASSWORD_MAX
}
