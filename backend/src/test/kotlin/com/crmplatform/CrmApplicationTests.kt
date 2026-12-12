package com.crmplatform

import org.junit.jupiter.api.Test
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import

@Import(TestcontainersConfiguration::class)
@SpringBootTest
class CrmApplicationTests {
  @Test
  fun contextLoads() {
    // Passing means the Spring context started and Flyway migrations applied to PostgreSQL.
  }
}
