package com.crmplatform

import org.springframework.boot.test.context.SpringBootTest
import org.springframework.context.annotation.Import

/** Full-context test against a Testcontainers PostgreSQL with a test-only JWT secret. */
@Import(TestcontainersConfiguration::class)
@SpringBootTest(
  properties = [
    "app.jwt.secret=test-secret-test-secret-test-secret-0123",
    "app.rate-limit.ip-requests-per-minute=100000",
    "app.auth.async-mail=false",
    "app.rate-limit.login-ip-budget=100000",
    "app.rate-limit.login-email-ceiling=100000",
    "app.rate-limit.reset-email-ceiling=100000",
  ],
)
annotation class IntegrationTest
