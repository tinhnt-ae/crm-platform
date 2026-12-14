package com.crmplatform.common.domain

import java.time.Clock
import java.time.Duration

/**
 * The system UTC clock, ticking in microseconds: the precision PostgreSQL stores in `timestamptz`. A timestamp put in
 * a write response then equals the value read back later. With nanosecond ticks (the JVM on Linux) the first response
 * would carry digits the database never stored.
 */
val DB_CLOCK: Clock = Clock.tick(Clock.systemUTC(), Duration.ofNanos(1_000))
