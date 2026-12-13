package com.crmplatform

import org.junit.jupiter.api.Test

@IntegrationTest
class CrmApplicationTests {
  @Test
  fun contextLoads() {
    // Passing means the Spring context started and Flyway migrations applied to PostgreSQL.
  }
}
