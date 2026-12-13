package com.crmplatform.auth

import com.crmplatform.TestcontainersConfiguration
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.test.context.SpringBootTest
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.context.annotation.Import
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.json.JsonMapper
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNotNull

/** An attacker must not be able to lock a victim out from their own address. Small limits make this quick to test. */
@Import(TestcontainersConfiguration::class, CapturingMailConfig::class)
@SpringBootTest(
  properties = [
    "app.jwt.secret=test-secret-test-secret-test-secret-0123",
    "app.auth.async-mail=false",
    "app.rate-limit.ip-requests-per-minute=100000",
    "app.rate-limit.login-attempts-per-email-ip=2",
    "app.rate-limit.login-ip-budget=4",
    "app.rate-limit.login-email-ceiling=3",
    "app.rate-limit.reset-attempts-per-email-ip=2",
    "app.rate-limit.reset-email-ceiling=3",
  ],
)
@AutoConfigureMockMvc
class LockoutTests(
  @Autowired private val mvc: MockMvc,
  @Autowired private val mail: CapturingMailSender,
) {
  private val json = JsonMapper()
  private val password = "correct-horse-battery"

  private fun email() = "lock-${UUID.randomUUID()}@example.com"

  private fun post(
    path: String,
    ip: String,
    body: Map<String, String>,
  ): ResultActions =
    mvc.perform(
      post(path)
        .contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(body))
        .with { it.apply { remoteAddr = ip } },
    )

  private fun register(email: String) =
    post("/api/auth/register", "10.9.9.9", mapOf("email" to email, "password" to password))
      .andExpect(status().isCreated)

  private fun login(
    email: String,
    ip: String,
    pw: String = password,
  ) = post("/api/auth/login", ip, mapOf("email" to email, "password" to pw))

  @Test
  fun `an attacker who exhausts their own bucket cannot lock the victim out`() {
    val victim = email()
    register(victim)
    login(victim, "198.51.100.1", "wrong-password-1").andExpect(status().isUnauthorized)
    login(victim, "198.51.100.1", "wrong-password-2").andExpect(status().isUnauthorized)
    // The attacker is now blocked, even with the right password.
    login(victim, "198.51.100.1").andExpect(status().isTooManyRequests)
    // The victim, from another address, is not.
    login(victim, "192.0.2.50").andExpect(status().isOk)
  }

  @Test
  fun `one address cannot spray many emails and a successful login does not refill its budget`() {
    val own = email()
    register(own)
    val ip = "198.51.100.2"
    login(email(), ip, "wrong-password-1").andExpect(status().isUnauthorized)
    login(own, ip).andExpect(status().isOk)
    login(email(), ip, "wrong-password-1").andExpect(status().isUnauthorized)
    login(own, ip).andExpect(status().isOk)
    login(email(), ip, "wrong-password-1").andExpect(status().isUnauthorized)
    login(own, ip).andExpect(status().isOk)
    login(email(), ip, "wrong-password-1").andExpect(status().isUnauthorized) // 4th failure: budget used up
    login(email(), ip, "wrong-password-1").andExpect(status().isTooManyRequests)
    login(own, ip).andExpect(status().isTooManyRequests)
  }

  @Test
  fun `guesses spread over many addresses hit the per-email ceiling`() {
    val victim = email()
    register(victim)
    login(victim, "198.51.100.11", "wrong-password-1").andExpect(status().isUnauthorized)
    login(victim, "198.51.100.12", "wrong-password-1").andExpect(status().isUnauthorized)
    login(victim, "198.51.100.13", "wrong-password-1").andExpect(status().isUnauthorized)
    // Documented residual risk: a distributed attacker can still block the account until the window passes.
    login(victim, "192.0.2.51").andExpect(status().isTooManyRequests)
  }

  @Test
  fun `successful logins do not consume the per-email ceiling`() {
    val user = email()
    register(user)
    repeat(6) { login(user, "198.51.100.${20 + it}").andExpect(status().isOk) }
  }

  @Test
  fun `an attacker cannot block the victim's password reset requests from another address`() {
    val victim = email()
    register(victim)

    fun request(ip: String): ResultActions =
      post("/api/auth/password-reset/request", ip, mapOf("email" to victim))
        .andExpect(status().isAccepted)

    request("198.51.100.31")
    request("198.51.100.31")
    val afterAttacker = assertNotNull(mail.tokens[victim])
    request("198.51.100.31") // attacker's pair exhausted: silently ignored
    assertEquals(afterAttacker, mail.tokens[victim])

    request("192.0.2.60") // victim from another address still gets a link
    val victimToken = assertNotNull(mail.tokens[victim])
    assertNotEquals(afterAttacker, victimToken)

    request("192.0.2.61") // per-email ceiling (3) reached: ignored
    assertEquals(victimToken, mail.tokens[victim])
  }
}
