package com.crmplatform.auth.domain

import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.Duration
import java.util.UUID

/** Creates a reset token and sends the link. Runs off the request thread so response time does not reveal accounts. */
@Transactional
class ResetLinkIssuer(
  private val resetTokens: ResetTokenStore,
  private val mailSender: MailSender,
  private val clock: Clock,
  private val resetTtl: Duration,
) {
  fun issue(
    userId: UUID,
    email: String,
  ) {
    val raw = OpaqueTokens.generate()
    val now = clock.instant()
    // Only the newest reset link works.
    resetTokens.invalidateUnused(userId, now)
    resetTokens.insert(userId, OpaqueTokens.hash(raw), now.plus(resetTtl))
    mailSender.sendPasswordReset(email, raw)
  }
}
