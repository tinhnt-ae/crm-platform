package com.crmplatform.auth.api.response

import java.time.Instant

data class TokenResponse(
  val accessToken: String,
  val accessTokenExpiresAt: Instant,
  val refreshToken: String,
  val tokenType: String = "Bearer",
)
