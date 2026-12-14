package com.crmplatform.auth.api.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class LoginRequest(
  @field:NotBlank @field:Size(max = 254) val email: String,
  @field:NotBlank @field:Size(max = PASSWORD_MAX) val password: String,
)
