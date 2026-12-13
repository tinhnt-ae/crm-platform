package com.crmplatform.auth.domain

import com.github.benmanes.caffeine.cache.Caffeine
import com.github.benmanes.caffeine.cache.Expiry
import java.time.Clock
import java.time.Duration

/**
 * Fixed-window, in-memory rate limiter. `tryAcquire` is atomic per key, so concurrent bursts cannot exceed the limit.
 * Single-instance only (no Redis by design); replace with a shared store if the backend is scaled out.
 *
 * Memory is bounded by [maxKeys] (Caffeine evicts when full). Spraying more than [maxKeys] one-off keys can evict
 * counters of keys that are being limited, which resets those limits. That only gives an attacker more guesses and
 * cannot lock anyone out. See docs/decisions/0001-authentication.md.
 */
class RateLimiter(
  private val maxEvents: Int,
  window: Duration,
  clock: Clock,
  maxKeys: Int = DEFAULT_MAX_KEYS,
) {
  private val windowNanos = window.toNanos()

  private val counters =
    Caffeine
      .newBuilder()
      .maximumSize(maxKeys.toLong())
      .executor { it.run() }
      .ticker { clock.instant().let { i -> i.epochSecond * NANOS_PER_SECOND + i.nano } }
      .expireAfter(
        object : Expiry<String, Int> {
          override fun expireAfterCreate(
            key: String,
            value: Int,
            currentTime: Long,
          ) = windowNanos

          // Updates keep the remaining time, so the window is fixed and not extended by activity.
          override fun expireAfterUpdate(
            key: String,
            value: Int,
            currentTime: Long,
            currentDuration: Long,
          ) = currentDuration

          override fun expireAfterRead(
            key: String,
            value: Int,
            currentTime: Long,
            currentDuration: Long,
          ) = currentDuration
        },
      ).build<String, Int>()

  /** Returns true and counts the event if the key is under its limit, false if it is limited. */
  fun tryAcquire(key: String): Boolean {
    var allowed = false
    counters.asMap().compute(key) { _, count ->
      val current = count ?: 0
      if (current < maxEvents) {
        allowed = true
        current + 1
      } else {
        current
      }
    }
    return allowed
  }

  fun reset(key: String) {
    counters.invalidate(key)
  }

  /**
   * Gives back one event, used to undo a reservation. The entry is dropped when it reaches zero, so rejected attempts
   * do not leave empty keys behind. Not tied to a window: if the window rolled over between reserve and release, the
   * new window gets one extra attempt (accepted, see docs/decisions/0001-authentication.md).
   */
  fun release(key: String) {
    counters.asMap().computeIfPresent(key) { _, count -> if (count <= 1) null else count - 1 }
  }

  /** Number of tracked keys after pending maintenance; for tests and diagnostics. */
  fun size(): Long {
    counters.cleanUp()
    return counters.estimatedSize()
  }

  companion object {
    const val DEFAULT_MAX_KEYS = 10_000
    private const val NANOS_PER_SECOND = 1_000_000_000L
  }
}
