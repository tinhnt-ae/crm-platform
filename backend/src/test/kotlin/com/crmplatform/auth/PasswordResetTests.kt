package com.crmplatform.auth

import com.crmplatform.IntegrationTest
import com.crmplatform.auth.domain.MailSender
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.TestConfiguration
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Import
import org.springframework.context.annotation.Primary
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.json.JsonMapper
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import kotlin.test.assertNotNull

class CapturingMailSender : MailSender {
  val tokens = ConcurrentHashMap<String, String>()

  override fun sendPasswordReset(
    email: String,
    resetToken: String,
  ) {
    tokens[email] = resetToken
  }
}

@TestConfiguration(proxyBeanMethods = false)
class CapturingMailConfig {
  @Bean
  @Primary
  fun capturingMailSender() = CapturingMailSender()
}

@IntegrationTest
@AutoConfigureMockMvc
@Import(CapturingMailConfig::class)
class PasswordResetTests(
  @Autowired private val mvc: MockMvc,
  @Autowired private val mail: CapturingMailSender,
) {
  private val json = JsonMapper()
  private val oldPassword = "old-password-123456"
  private val newPassword = "brand-new-password-1"

  private fun postJson(
    path: String,
    body: Map<String, String>,
  ) = mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))

  @Test
  fun `reset changes the password, is single use and revokes sessions`() {
    val email = "reset-${UUID.randomUUID()}@example.com"
    postJson("/api/auth/register", mapOf("email" to email, "password" to oldPassword)).andExpect(status().isCreated)
    val refresh =
      json
        .readTree(
          postJson("/api/auth/login", mapOf("email" to email, "password" to oldPassword))
            .andReturn()
            .response.contentAsString,
        )["refreshToken"]
        .asString()

    postJson("/api/auth/password-reset/request", mapOf("email" to email)).andExpect(status().isAccepted)
    val token = assertNotNull(mail.tokens[email])

    postJson("/api/auth/password-reset/confirm", mapOf("token" to token, "newPassword" to newPassword))
      .andExpect(status().isNoContent)
    // Token cannot be reused.
    postJson("/api/auth/password-reset/confirm", mapOf("token" to token, "newPassword" to "another-password-12"))
      .andExpect(status().isUnauthorized)
    // Old sessions are gone, old password fails, new password works.
    postJson("/api/auth/refresh", mapOf("refreshToken" to refresh)).andExpect(status().isUnauthorized)
    postJson("/api/auth/login", mapOf("email" to email, "password" to oldPassword)).andExpect(status().isUnauthorized)
    postJson("/api/auth/login", mapOf("email" to email, "password" to newPassword)).andExpect(status().isOk)
  }

  @Test
  fun `unknown reset token is rejected`() {
    postJson("/api/auth/password-reset/confirm", mapOf("token" to "bogus", "newPassword" to newPassword))
      .andExpect(status().isUnauthorized)
  }

  @Test
  fun `a newer reset request invalidates the older link, and a reset invalidates the rest`() {
    val email = "reset2-${UUID.randomUUID()}@example.com"
    postJson("/api/auth/register", mapOf("email" to email, "password" to oldPassword)).andExpect(status().isCreated)

    postJson("/api/auth/password-reset/request", mapOf("email" to email)).andExpect(status().isAccepted)
    val first = assertNotNull(mail.tokens[email])
    postJson("/api/auth/password-reset/request", mapOf("email" to email)).andExpect(status().isAccepted)
    val second = assertNotNull(mail.tokens[email])

    postJson("/api/auth/password-reset/confirm", mapOf("token" to first, "newPassword" to newPassword))
      .andExpect(status().isUnauthorized)
    postJson("/api/auth/password-reset/confirm", mapOf("token" to second, "newPassword" to newPassword))
      .andExpect(status().isNoContent)
  }

  @Test
  fun `reset requests are limited per email without revealing it`() {
    val email = "limited-${UUID.randomUUID()}@example.com"
    postJson("/api/auth/register", mapOf("email" to email, "password" to oldPassword)).andExpect(status().isCreated)
    repeat(3) { postJson("/api/auth/password-reset/request", mapOf("email" to email)).andExpect(status().isAccepted) }
    val third = assertNotNull(mail.tokens[email])
    // The 4th request still answers 202 but sends nothing, so the latest link is unchanged.
    postJson("/api/auth/password-reset/request", mapOf("email" to email)).andExpect(status().isAccepted)
    kotlin.test.assertEquals(third, mail.tokens[email])
  }
}
