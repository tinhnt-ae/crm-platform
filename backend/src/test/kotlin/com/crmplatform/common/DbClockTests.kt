package com.crmplatform.common

import com.crmplatform.common.domain.DB_CLOCK
import org.junit.jupiter.api.Test
import kotlin.test.assertEquals

/** Timestamps must not carry more precision than PostgreSQL stores, or write responses disagree with later reads. */
class DbClockTests {
  @Test
  fun `the clock never has sub-microsecond digits`() {
    repeat(1_000) { assertEquals(0, DB_CLOCK.instant().nano % 1_000) }
  }
}
