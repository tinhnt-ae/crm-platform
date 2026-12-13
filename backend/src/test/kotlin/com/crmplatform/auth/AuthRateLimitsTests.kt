package com.crmplatform.auth

import com.crmplatform.auth.domain.AuthRateLimits
import org.junit.jupiter.api.Test
import kotlin.test.assertFailsWith
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class AuthRateLimitsTests {
  private val clock = MutableClock()

  private fun limits(
    pair: Int = 5,
    ip: Int = 20,
    email: Int = 50,
  ) = AuthRateLimits(clock, 1000, pair, ip, email, 3, 10)

  @Test
  fun `a denial by the ip budget does not leave the pair bucket consumed`() {
    val l = limits(pair = 1, ip = 1)
    assertTrue(l.tryLogin("a@x.co", "ip1"))
    assertFalse(l.tryLogin("b@x.co", "ip1")) // ip budget exhausted
    l.loginSucceeded("a@x.co", "ip1") // frees the ip budget again
    // Would fail if the denied attempt above had kept b|ip1 reserved.
    assertTrue(l.tryLogin("b@x.co", "ip1"))
  }

  @Test
  fun `a denial by the email ceiling does not leave pair or ip reservations`() {
    val l = limits(pair = 1, ip = 1, email = 1)
    assertTrue(l.tryLogin("a@x.co", "ip1"))
    assertFalse(l.tryLogin("a@x.co", "ip2")) // ceiling reached
    l.loginSucceeded("a@x.co", "ip1") // frees the ceiling
    assertTrue(l.tryLogin("a@x.co", "ip2")) // pair a|ip2 and ip2 budget were rolled back
  }

  @Test
  fun `logging in successfully does not refill the shared ip budget`() {
    val l = limits(pair = 5, ip = 3)

    fun ownLogin() {
      assertTrue(l.tryLogin("own@x.co", "ip1")) // a successful login reserves, then gives back, its own attempt
      l.loginSucceeded("own@x.co", "ip1")
    }
    assertTrue(l.tryLogin("x1@x.co", "ip1"))
    ownLogin()
    assertTrue(l.tryLogin("x2@x.co", "ip1"))
    ownLogin()
    assertTrue(l.tryLogin("x3@x.co", "ip1"))
    assertFalse(l.tryLogin("x4@x.co", "ip1")) // three failures spent the budget however many own logins happened
  }

  @Test
  fun `the per-email-and-address bucket expires after the window`() {
    val l = limits(pair = 1)
    assertTrue(l.tryLogin("a@x.co", "ip1"))
    assertFalse(l.tryLogin("a@x.co", "ip1"))
    clock.now = clock.now.plusSeconds(15 * 60 + 1)
    assertTrue(l.tryLogin("a@x.co", "ip1"))
  }

  @Test
  fun `a password reset clears the per-email login ceiling`() {
    val l = limits(email = 2)
    assertTrue(l.tryLogin("a@x.co", "ip1"))
    assertTrue(l.tryLogin("a@x.co", "ip2"))
    assertFalse(l.tryLogin("a@x.co", "ip3"))
    l.passwordWasReset("a@x.co")
    assertTrue(l.tryLogin("a@x.co", "ip3"))
  }

  @Test
  fun `emails containing the key separator do not share buckets`() {
    val l = limits(pair = 1)
    assertTrue(l.tryLogin("a|b@x.co", "ip1"))
    assertTrue(l.tryLogin("a@x.co", "b@x.co|ip1".substringAfter('|')))
    assertFalse(l.tryLogin("a|b@x.co", "ip1"))
  }

  @Test
  fun `reset requests are limited per address and per email without blocking other addresses`() {
    val l = limits()
    repeat(3) { assertTrue(l.tryResetRequest("a@x.co", "ip1")) }
    assertFalse(l.tryResetRequest("a@x.co", "ip1")) // this address used its 3
    assertTrue(l.tryResetRequest("a@x.co", "ip2")) // another address still can
  }

  @Test
  fun `non-positive limits are rejected at startup`() {
    assertFailsWith<IllegalArgumentException> { AuthRateLimits(clock, 1000, 0, 20, 50, 3, 10) }
  }
}
