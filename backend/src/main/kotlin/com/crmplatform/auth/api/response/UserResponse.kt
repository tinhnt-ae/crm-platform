package com.crmplatform.auth.api.response

import java.util.UUID

data class UserResponse(
  val id: UUID,
  val email: String,
)
