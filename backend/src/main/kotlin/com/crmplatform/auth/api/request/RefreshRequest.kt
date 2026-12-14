package com.crmplatform.auth.api.request

import jakarta.validation.constraints.NotBlank
import jakarta.validation.constraints.Size

data class RefreshRequest(
  @field:NotBlank @field:Size(max = 200) val refreshToken: String,
)
