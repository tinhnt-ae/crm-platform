package com.crmplatform.auth.domain

import com.crmplatform.auth.infrastructure.PasswordResetTokenEntity
import com.crmplatform.auth.infrastructure.PasswordResetTokenRepository
import com.crmplatform.auth.infrastructure.RefreshTokenEntity
import com.crmplatform.auth.infrastructure.RefreshTokenRepository
import com.crmplatform.auth.infrastructure.UserEntity
import com.crmplatform.auth.infrastructure.UserRepository
import org.springframework.beans.factory.annotation.Qualifier
import org.springframework.beans.factory.annotation.Value
import org.springframework.dao.DataIntegrityViolationException
import org.springframework.security.crypto.password.PasswordEncoder
import org.springframework.stereotype.Service
import org.springframework.transaction.annotation.Transactional
import java.time.Clock
import java.time.Duration
import java.util.UUID
import java.util.concurrent.Executor
import java.util.concurrent.RejectedExecutionException

data class TokenPair(
  val accessToken: String,
  val accessTokenExpiresAt: java.time.Instant,
  val refreshToken: String,
)

data class UserView(
  val id: UUID,
  val email: String,
)

@Service
class AuthService(
  private val users: UserRepository,
  private val refreshTokens: RefreshTokenRepository,
  private val resetTokens: PasswordResetTokenRepository,
  private val resetLinkIssuer: ResetLinkIssuer,
  @Qualifier("authTaskExecutor") private val authExecutor: Executor,
  private val passwordEncoder: PasswordEncoder,
  private val accessTokens: AccessTokenIssuer,
  private val limits: AuthRateLimits,
  private val clock: Clock,
  @Value("\${app.auth.refresh-token-ttl:P14D}") private val refreshTtl: Duration,
) {
  // Compared against when the email is unknown so response time does not reveal which emails exist.
  // Computed eagerly so even the first unknown-email login pays only one bcrypt check.
  private val dummyHash: String = passwordEncoder.encode("dummy-password-for-timing")!!

  @Transactional
  fun register(
    email: String,
    password: String,
  ): UserView {
    val normalized = normalize(email)
    if (users.existsByEmail(normalized)) throw EmailAlreadyRegisteredException()
    val user = UserEntity(UUID.randomUUID(), normalized, passwordEncoder.encode(password)!!)
    try {
      users.saveAndFlush(user)
    } catch (_: DataIntegrityViolationException) {
      throw EmailAlreadyRegisteredException()
    }
    return UserView(user.id, user.email)
  }

  // Not transactional: the bcrypt check should not hold a database connection.
  fun login(
    email: String,
    password: String,
    client: String,
  ): TokenPair {
    val key = normalize(email)
    // Reserve the attempt before checking the password, so concurrent guesses cannot exceed the limits.
    if (!limits.tryLogin(key, client)) throw TooManyAttemptsException()
    val user = users.findByEmail(key)
    val hash = user?.passwordHash ?: dummyHash
    val matches = passwordEncoder.matches(password, hash)
    if (user == null || !matches || !user.enabled) throw InvalidCredentialsException()
    limits.loginSucceeded(key, client)
    return issuePair(user, UUID.randomUUID())
  }

  @Transactional(noRollbackFor = [InvalidTokenException::class])
  fun refresh(rawToken: String): TokenPair {
    val stored = refreshTokens.findByTokenHash(OpaqueTokens.hash(rawToken)) ?: throw InvalidTokenException()
    val now = clock.instant()
    if (stored.revokedAt != null) {
      // A rotated token was presented again: assume theft and kill the whole family.
      refreshTokens.revokeFamily(stored.familyId, now)
      rejectToken()
    }
    // Atomic claim: of two concurrent requests with the same token only one wins; the loser is treated as reuse.
    if (refreshTokens.claim(stored.id, now) == 0) {
      refreshTokens.revokeFamily(stored.familyId, now)
      rejectToken()
    }
    val user = users.findById(stored.userId).orElse(null)
    if (user == null || !user.enabled || stored.expiresAt.isBefore(now)) rejectToken()
    return issuePair(user, stored.familyId)
  }

  @Transactional
  fun logout(rawToken: String) {
    val stored = refreshTokens.findByTokenHash(OpaqueTokens.hash(rawToken)) ?: return
    refreshTokens.revokeFamily(stored.familyId, clock.instant())
  }

  @Transactional(readOnly = true)
  fun currentUser(userId: UUID): UserView? = users.findById(userId).map { UserView(it.id, it.email) }.orElse(null)

  /** Always returns normally. The token and mail work runs asynchronously so timing does not reveal accounts. */
  fun requestPasswordReset(
    email: String,
    client: String,
  ) {
    val normalized = normalize(email)
    if (!limits.tryResetRequest(normalized, client)) return
    val user = users.findByEmail(normalized)?.takeIf { it.enabled } ?: return
    try {
      authExecutor.execute { resetLinkIssuer.issue(user.id, user.email) }
    } catch (_: RejectedExecutionException) {
      // Queue full: drop the request silently rather than reveal anything or fail the response.
    }
  }

  @Transactional(noRollbackFor = [InvalidTokenException::class])
  fun resetPassword(
    rawToken: String,
    newPassword: String,
  ) {
    val token = resetTokens.findByTokenHash(OpaqueTokens.hash(rawToken)) ?: rejectToken()
    val now = clock.instant()
    // Atomic single-use claim; also rejects expired tokens.
    if (resetTokens.claim(token.id, now) == 0) rejectToken()
    val user = users.findById(token.userId).orElse(null)
    if (user == null || !user.enabled) rejectToken()
    user.passwordHash = passwordEncoder.encode(newPassword)!!
    // Existing sessions must not survive a password reset.
    refreshTokens.revokeAllForUser(user.id, now)
    resetTokens.invalidateUnused(user.id, now)
    limits.passwordWasReset(user.email)
  }

  private fun issuePair(
    user: UserEntity,
    familyId: UUID,
  ): TokenPair {
    val raw = OpaqueTokens.generate()
    refreshTokens.save(
      RefreshTokenEntity(
        id = UUID.randomUUID(),
        userId = user.id,
        familyId = familyId,
        tokenHash = OpaqueTokens.hash(raw),
        expiresAt = clock.instant().plus(refreshTtl),
      ),
    )
    val access = accessTokens.issue(user.id, user.email)
    return TokenPair(access.token, access.expiresAt, raw)
  }

  private fun rejectToken(): Nothing = throw InvalidTokenException()

  private fun normalize(email: String) = email.trim().lowercase()
}
