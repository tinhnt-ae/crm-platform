package com.crmplatform.auth.domain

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

/**
 * Registration, login, token rotation and password reset. Transactions are declared per method because [login] must
 * not hold one, so the class and every public method are explicitly open for the transaction proxy.
 */
open class AuthService(
  private val users: UserStore,
  private val refreshTokens: RefreshTokenStore,
  private val resetTokens: ResetTokenStore,
  private val resetLinkIssuer: ResetLinkIssuer,
  private val authExecutor: Executor,
  private val passwords: PasswordHasher,
  private val accessTokens: AccessTokenIssuer,
  private val limits: AuthRateLimits,
  private val clock: Clock,
  private val refreshTtl: Duration,
) {
  // Compared against when the email is unknown so response time does not reveal which emails exist.
  // Computed eagerly so even the first unknown-email login pays only one bcrypt check.
  private val dummyHash: String = passwords.hash("dummy-password-for-timing")

  @Transactional
  open fun register(
    email: String,
    password: String,
  ): UserView {
    val normalized = normalize(email)
    if (users.existsByEmail(normalized)) throw EmailAlreadyRegisteredException()
    val user = users.insert(normalized, passwords.hash(password))
    return UserView(user.id, user.email)
  }

  // Not transactional: the bcrypt check should not hold a database connection.
  open fun login(
    email: String,
    password: String,
    client: String,
  ): TokenPair {
    val key = normalize(email)
    // Reserve the attempt before checking the password, so concurrent guesses cannot exceed the limits.
    if (!limits.tryLogin(key, client)) throw TooManyAttemptsException()
    val user = users.findByEmail(key)
    val hash = user?.passwordHash ?: dummyHash
    val matches = passwords.matches(password, hash)
    if (user == null || !matches || !user.enabled) throw InvalidCredentialsException()
    limits.loginSucceeded(key, client)
    return issuePair(user, UUID.randomUUID())
  }

  @Transactional(noRollbackFor = [InvalidTokenException::class])
  open fun refresh(rawToken: String): TokenPair {
    val stored = refreshTokens.findByHash(OpaqueTokens.hash(rawToken)) ?: throw InvalidTokenException()
    val now = clock.instant()
    if (stored.revokedAt != null) {
      // A rotated token was presented again: assume theft and kill the whole family.
      refreshTokens.revokeFamily(stored.familyId, now)
      rejectToken()
    }
    // Atomic claim: of two concurrent requests with the same token only one wins; the loser is treated as reuse.
    if (!refreshTokens.claim(stored.id, now)) {
      refreshTokens.revokeFamily(stored.familyId, now)
      rejectToken()
    }
    val user = users.find(stored.userId)
    if (user == null || !user.enabled || stored.expiresAt.isBefore(now)) rejectToken()
    return issuePair(user, stored.familyId)
  }

  @Transactional
  open fun logout(rawToken: String) {
    val stored = refreshTokens.findByHash(OpaqueTokens.hash(rawToken)) ?: return
    refreshTokens.revokeFamily(stored.familyId, clock.instant())
  }

  @Transactional(readOnly = true)
  open fun currentUser(userId: UUID): UserView? = users.find(userId)?.let { UserView(it.id, it.email) }

  /** Always returns normally. The token and mail work runs asynchronously so timing does not reveal accounts. */
  open fun requestPasswordReset(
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
  open fun resetPassword(
    rawToken: String,
    newPassword: String,
  ) {
    val token = resetTokens.findByHash(OpaqueTokens.hash(rawToken)) ?: rejectToken()
    val now = clock.instant()
    // Atomic single-use claim; also rejects expired tokens.
    if (!resetTokens.claim(token.id, now)) rejectToken()
    val user = users.find(token.userId)
    if (user == null || !user.enabled) rejectToken()
    users.changePassword(user.id, passwords.hash(newPassword))
    // Existing sessions must not survive a password reset.
    refreshTokens.revokeAllForUser(user.id, now)
    resetTokens.invalidateUnused(user.id, now)
    limits.passwordWasReset(user.email)
  }

  private fun issuePair(
    user: UserAccount,
    familyId: UUID,
  ): TokenPair {
    val raw = OpaqueTokens.generate()
    refreshTokens.insert(user.id, familyId, OpaqueTokens.hash(raw), clock.instant().plus(refreshTtl))
    val access = accessTokens.issue(user.id, user.email)
    return TokenPair(access.token, access.expiresAt, raw)
  }

  private fun rejectToken(): Nothing = throw InvalidTokenException()

  private fun normalize(email: String) = email.trim().lowercase()
}
