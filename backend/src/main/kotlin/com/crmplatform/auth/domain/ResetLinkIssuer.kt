package com.crmplatform.auth.domain

import com.crmplatform.auth.infrastructure.PasswordResetTokenEntity
import com.crmplatform.auth.infrastructure.PasswordResetTokenRepository
import org.springframework.beans.factory.annotation.Value
import org.springframework.stereotype.Component
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.Duration
import java.util.UUID

/** Creates a reset token and sends the link. Runs off the request thread so response time does not reveal accounts. */
@Component
class ResetLinkIssuer(
  private val resetTokens: PasswordResetTokenRepository,
  private val mailSender: MailSender,
  private val clock: Clock,
  @Value("\${app.auth.reset-token-ttl:PT1H}") private val resetTtl: Duration,
) {
  @Transactional
  fun issue(
    userId: UUID,
    email: String,
  ) {
    val raw = OpaqueTokens.generate()
    val now = clock.instant()
    // Only the newest reset link works.
    resetTokens.invalidateUnused(userId, now)
    resetTokens.save(
      PasswordResetTokenEntity(
        id = UUID.randomUUID(),
        userId = userId,
        tokenHash = OpaqueTokens.hash(raw),
        expiresAt = now.plus(resetTtl),
      ),
    )
    mailSender.sendPasswordReset(email, raw)
  }
}
