package com.crmplatform.auth.domain

import java.time.Clock
import java.time.Duration

/**
 * Rate limits for the unauthenticated auth endpoints.
 *
 * Login and reset limits are never keyed by email alone, so an attacker cannot use up a victim's allowance from
 * their own address. Per email there is only a high ceiling, which needs many distinct addresses to reach.
 * Reservations are taken before the password is checked so concurrent guesses cannot exceed a limit.
 */
class AuthRateLimits(
  clock: Clock,
  ipPerMinute: Int,
  loginPairAttempts: Int,
  loginIpBudget: Int,
  loginEmailCeiling: Int,
  resetPairAttempts: Int,
  resetEmailCeiling: Int,
) {
  init {
    require(
      listOf(ipPerMinute, loginPairAttempts, loginIpBudget, loginEmailCeiling, resetPairAttempts, resetEmailCeiling)
        .all { it > 0 },
    ) { "app.rate-limit.* values must be positive" }
  }

  /** Every request to the auth endpoints, per client address. */
  val perIp = RateLimiter(ipPerMinute, Duration.ofMinutes(1), clock)

  private val loginPair = RateLimiter(loginPairAttempts, LOGIN_WINDOW, clock)
  private val loginIp = RateLimiter(loginIpBudget, LOGIN_WINDOW, clock)
  private val loginEmail = RateLimiter(loginEmailCeiling, LOGIN_WINDOW, clock)
  private val resetPair = RateLimiter(resetPairAttempts, RESET_WINDOW, clock)
  private val resetEmail = RateLimiter(resetEmailCeiling, RESET_WINDOW, clock)

  /**
   * Reserves a login attempt for this email from this client. Returns false if any limit is exhausted, in which case
   * nothing stays reserved.
   */
  fun tryLogin(
    email: String,
    client: String,
  ): Boolean = reserveAll(loginPair to pairKey(email, client), loginIp to client, loginEmail to email)

  /**
   * Call after a correct password. Clears this client's own bucket for the email; the shared budgets only get this one
   * attempt back, so logging in to an account you own does not refill the budget for guessing other accounts.
   */
  fun loginSucceeded(
    email: String,
    client: String,
  ) {
    loginPair.reset(pairKey(email, client))
    loginIp.release(client)
    loginEmail.release(email)
  }

  /** After a password reset the per-email ceiling no longer applies to the old password's guesses. */
  fun passwordWasReset(email: String) {
    loginEmail.reset(email)
  }

  /** Reserves a reset request. False means "ignore silently" so accounts are not revealed. */
  fun tryResetRequest(
    email: String,
    client: String,
  ): Boolean = reserveAll(resetPair to pairKey(email, client), resetEmail to email)

  /**
   * Reserves one event in each limiter in order; if any denies, the ones already taken are given back.
   * Not atomic across limiters: under concurrency a count can be briefly inflated before the rollback, so a legitimate
   * request may rarely get a spurious 429. That fails closed and is accepted.
   */
  private fun reserveAll(vararg reservations: Pair<RateLimiter, String>): Boolean {
    val taken = mutableListOf<Pair<RateLimiter, String>>()
    for (reservation in reservations) {
      if (!reservation.first.tryAcquire(reservation.second)) {
        taken.forEach { (limiter, key) -> limiter.release(key) }
        return false
      }
      taken += reservation
    }
    return true
  }

  private fun pairKey(
    email: String,
    client: String,
  ) = "$email|$client"

  private companion object {
    val LOGIN_WINDOW: Duration = Duration.ofMinutes(15)
    val RESET_WINDOW: Duration = Duration.ofHours(1)
  }
}
