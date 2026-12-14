package com.crmplatform.auth.api.request

import jakarta.validation.constraints.Email
import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class PasswordResetRequest(
  @field:NotBlank @field:Email @field:Size(max = 254) val email: String,
)
