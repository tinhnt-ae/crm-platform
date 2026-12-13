package com.crmplatform.auth.domain

import java.time.Instant
import java.util.UUID

/** Issues signed access tokens. Implemented in infrastructure so the domain stays JWT-library free. */
interface AccessTokenIssuer {
  fun issue(
    userId: UUID,
    email: String,
  ): IssuedAccessToken
}

data class IssuedAccessToken(
  val token: String,
  val expiresAt: Instant,
)

/** Delivers password reset links. Real email delivery is deferred; see docs/decisions/0001-authentication.md. */
interface MailSender {
  fun sendPasswordReset(
    email: String,
    resetToken: String,
  )
}
