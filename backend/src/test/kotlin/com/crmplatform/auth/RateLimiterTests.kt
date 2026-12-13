package com.crmplatform.auth

import com.crmplatform.auth.domain.RateLimiter
import org.junit.jupiter.api.Test
import java.time.Duration
import java.util.concurrent.Executors
import kotlin.test.assertEquals
import kotlin.test.assertFalse
import kotlin.test.assertTrue

class RateLimiterTests {
  @Test
  fun `allows up to the limit then blocks, per key`() {
    val limiter = RateLimiter(2, Duration.ofMinutes(1), MutableClock())
    assertTrue(limiter.tryAcquire("a"))
    assertTrue(limiter.tryAcquire("a"))
    assertFalse(limiter.tryAcquire("a"))
    assertTrue(limiter.tryAcquire("b"))
  }

  @Test
  fun `window expires and reset clears the key`() {
    val clock = MutableClock()
    val limiter = RateLimiter(1, Duration.ofMinutes(1), clock)
    assertTrue(limiter.tryAcquire("a"))
    assertFalse(limiter.tryAcquire("a"))
    clock.now = clock.now.plusSeconds(61)
    assertTrue(limiter.tryAcquire("a"))
    assertFalse(limiter.tryAcquire("a"))
    limiter.reset("a")
    assertTrue(limiter.tryAcquire("a"))
  }

  @Test
  fun `concurrent bursts never exceed the limit`() {
    val limiter = RateLimiter(5, Duration.ofMinutes(1), MutableClock())
    val pool = Executors.newFixedThreadPool(16)
    try {
      val allowed = (1..200).map { pool.submit<Boolean> { limiter.tryAcquire("k") } }.count { it.get() }
      assertEquals(5, allowed)
    } finally {
      pool.shutdown()
    }
  }

  @Test
  fun `memory stays bounded under many distinct keys`() {
    val limiter = RateLimiter(1, Duration.ofMinutes(1), MutableClock(), maxKeys = 100)
    repeat(1_000) { limiter.tryAcquire("key-$it") }
    assertTrue(limiter.size() <= 100, "tracked keys: ${limiter.size()}")
    // A fresh key is still accepted after heavy spraying.
    assertTrue(limiter.tryAcquire("fresh"))
  }

  @Test
  fun `release gives back one event and never goes below zero`() {
    val limiter = RateLimiter(2, Duration.ofMinutes(1), MutableClock())
    limiter.release("a") // unknown key: no effect
    assertTrue(limiter.tryAcquire("a"))
    assertTrue(limiter.tryAcquire("a"))
    assertFalse(limiter.tryAcquire("a"))
    limiter.release("a")
    assertTrue(limiter.tryAcquire("a"))
    assertFalse(limiter.tryAcquire("a"))
    repeat(5) { limiter.release("a") }
    assertTrue(limiter.tryAcquire("a"))
    assertTrue(limiter.tryAcquire("a"))
    assertFalse(limiter.tryAcquire("a"))
  }

  @Test
  fun `releasing to zero drops the entry`() {
    val limiter = RateLimiter(1, Duration.ofMinutes(1), MutableClock())
    assertTrue(limiter.tryAcquire("a"))
    limiter.release("a")
    assertEquals(0, limiter.size())
  }
}
