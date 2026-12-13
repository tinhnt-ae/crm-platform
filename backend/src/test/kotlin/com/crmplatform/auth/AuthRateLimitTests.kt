package com.crmplatform.auth

import com.crmplatform.TestcontainersConfiguration
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.header
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID

@Import(TestcontainersConfiguration::class)
@SpringBootTest(
  properties = [
    "app.jwt.secret=test-secret-test-secret-test-secret-0123",
    "app.rate-limit.ip-requests-per-minute=5",
    "app.auth.async-mail=false",
  ],
)
@AutoConfigureMockMvc
class AuthRateLimitTests(
  @Autowired private val mvc: MockMvc,
) {
  private fun resetRequest(email: String) =
    mvc.perform(
      post("/api/auth/password-reset/request")
        .contentType(MediaType.APPLICATION_JSON)
        .content("""{"email":"$email"}""")
        .with { it.apply { remoteAddr = "203.0.113.7" } },
    )

  @Test
  fun `auth endpoints are limited per client address with Retry-After`() {
    repeat(5) { resetRequest("rl-${UUID.randomUUID()}@example.com").andExpect(status().isAccepted) }
    resetRequest("rl-${UUID.randomUUID()}@example.com")
      .andExpect(status().isTooManyRequests)
      .andExpect(header().string("Retry-After", "60"))
  }

  @Test
  fun `other addresses and non-auth paths are not affected`() {
    repeat(6) {
      mvc
        .perform(
          post("/api/auth/password-reset/request")
            .contentType(MediaType.APPLICATION_JSON)
            .content("""{"email":"x-$it@example.com"}""")
            .with { r -> r.apply { remoteAddr = "198.51.100.${it + 1}" } },
        ).andExpect(status().isAccepted)
    }
    repeat(10) { mvc.perform(get("/actuator/health")).andExpect(status().isOk) }
  }

  private fun postFrom(
    path: String,
    ip: String,
    bearer: String? = null,
  ) = mvc.perform(
    post(java.net.URI.create(path)) // a URI keeps %61 as sent; a String template would re-encode the %
      .contentType(MediaType.APPLICATION_JSON)
      .content("""{"email":"enc-${UUID.randomUUID()}@example.com"}""")
      .apply { if (bearer != null) header("Authorization", "Bearer $bearer") }
      .with { it.apply { remoteAddr = ip } },
  )

  @Test
  fun `percent-encoded paths cannot dodge the per-address limit`() {
    repeat(5) { postFrom("/api/%61uth/password-reset/request", "203.0.113.50") }
    postFrom("/api/auth/password-reset/request", "203.0.113.50").andExpect(status().isTooManyRequests)
  }

  @Test
  fun `requests with a malformed bearer header are counted and limited`() {
    repeat(5) { postFrom("/api/auth/password-reset/request", "203.0.113.60", bearer = "garbage") }
    postFrom("/api/auth/password-reset/request", "203.0.113.60", bearer = "garbage")
      .andExpect(status().isTooManyRequests)
  }
}
