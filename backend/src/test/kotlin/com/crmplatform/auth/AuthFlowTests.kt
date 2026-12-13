package com.crmplatform.auth

import com.crmplatform.IntegrationTest
import com.crmplatform.auth.infrastructure.RefreshTokenRepository
import com.crmplatform.auth.infrastructure.UserRepository
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.json.JsonMapper
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertTrue

@IntegrationTest
@AutoConfigureMockMvc
class AuthFlowTests(
  @Autowired private val mvc: MockMvc,
  @Autowired private val users: UserRepository,
  @Autowired private val refreshTokens: RefreshTokenRepository,
) {
  private val json = JsonMapper()
  private val password = "correct-horse-battery"

  private fun email() = "user-${UUID.randomUUID()}@example.com"

  private fun postJson(
    path: String,
    body: Map<String, String>,
  ) = mvc.perform(post(path).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body)))

  private fun register(email: String) = postJson("/api/auth/register", mapOf("email" to email, "password" to password))

  private fun login(email: String): Pair<String, String> {
    val body =
      postJson("/api/auth/login", mapOf("email" to email, "password" to password))
        .andExpect(status().isOk)
        .andReturn()
        .response.contentAsString
    val node = json.readTree(body)
    return node["accessToken"].asString() to node["refreshToken"].asString()
  }

  @Test
  fun `register stores a hashed password and rejects duplicates`() {
    val email = email()
    register(email).andExpect(status().isCreated).andExpect(jsonPath("$.email").value(email))
    val stored = users.findByEmail(email)!!
    assertNotEquals(password, stored.passwordHash)
    assertTrue(stored.passwordHash.startsWith("\$2"))
    register(email.uppercase()).andExpect(status().isConflict)
  }

  @Test
  fun `register validates email and password length`() {
    postJson("/api/auth/register", mapOf("email" to "nope", "password" to password)).andExpect(status().isBadRequest)
    postJson("/api/auth/register", mapOf("email" to email(), "password" to "short")).andExpect(status().isBadRequest)
  }

  @Test
  fun `login returns tokens that authenticate me`() {
    val email = email()
    register(email)
    val (access, _) = login(email)
    mvc
      .perform(get("/api/me").header("Authorization", "Bearer $access"))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.email").value(email))
  }

  @Test
  fun `wrong password and unknown email give the same response`() {
    val email = email()
    register(email)
    val wrong = postJson("/api/auth/login", mapOf("email" to email, "password" to "wrong-password-123"))
    val unknown = postJson("/api/auth/login", mapOf("email" to email(), "password" to "wrong-password-123"))
    wrong.andExpect(status().isUnauthorized)
    unknown.andExpect(status().isUnauthorized)
    assertEquals(wrong.andReturn().response.contentAsString, unknown.andReturn().response.contentAsString)
  }

  @Test
  fun `login is throttled after repeated failures`() {
    val email = email()
    register(email)
    repeat(5) {
      postJson("/api/auth/login", mapOf("email" to email, "password" to "wrong-password-123"))
        .andExpect(status().isUnauthorized)
    }
    postJson("/api/auth/login", mapOf("email" to email, "password" to password)).andExpect(status().isTooManyRequests)
  }

  @Test
  fun `refresh rotates the token and reuse revokes the whole family`() {
    val email = email()
    register(email)
    val (_, first) = login(email)
    val rotated =
      postJson("/api/auth/refresh", mapOf("refreshToken" to first))
        .andExpect(status().isOk)
        .andReturn()
        .response.contentAsString
    val second = json.readTree(rotated)["refreshToken"].asString()
    assertNotEquals(first, second)

    // Replaying the old token is treated as theft: it fails and kills the new token too.
    postJson("/api/auth/refresh", mapOf("refreshToken" to first)).andExpect(status().isUnauthorized)
    postJson("/api/auth/refresh", mapOf("refreshToken" to second)).andExpect(status().isUnauthorized)
  }

  @Test
  fun `logout revokes the refresh token`() {
    val email = email()
    register(email)
    val (_, refresh) = login(email)
    postJson("/api/auth/logout", mapOf("refreshToken" to refresh)).andExpect(status().isNoContent)
    postJson("/api/auth/refresh", mapOf("refreshToken" to refresh)).andExpect(status().isUnauthorized)
  }

  @Test
  fun `refresh tokens are stored hashed`() {
    val email = email()
    register(email)
    val (_, refresh) = login(email)
    assertTrue(refreshTokens.findByTokenHash(refresh) == null)
  }

  @Test
  fun `unauthenticated and tampered requests get 401`() {
    mvc.perform(get("/api/me")).andExpect(status().isUnauthorized)
    mvc
      .perform(get("/api/me").header("Authorization", "Bearer not.a.jwt"))
      .andExpect(status().isUnauthorized)
    val email = email()
    register(email)
    val (access, _) = login(email)
    val tampered = access.dropLast(3) + "abc"
    mvc.perform(get("/api/me").header("Authorization", "Bearer $tampered")).andExpect(status().isUnauthorized)
  }

  @Test
  fun `health is public and other paths need auth`() {
    mvc.perform(get("/actuator/health")).andExpect(status().isOk)
    mvc.perform(get("/api/customers")).andExpect(status().isUnauthorized)
  }

  @Test
  fun `swagger is not exposed outside the local profile`() {
    mvc.perform(get("/v3/api-docs")).andExpect(status().isUnauthorized)
    mvc.perform(get("/swagger-ui.html")).andExpect(status().isUnauthorized)
  }

  @Test
  fun `password reset request never reveals whether the account exists`() {
    postJson("/api/auth/password-reset/request", mapOf("email" to email())).andExpect(status().isAccepted)
  }

  @Test
  fun `concurrent refresh with one token yields at most one new session`() {
    val email = email()
    register(email)
    val (_, refresh) = login(email)
    val pool =
      java.util.concurrent.Executors
        .newFixedThreadPool(4)
    try {
      val results =
        (1..4)
          .map {
            pool.submit<Int> {
              postJson("/api/auth/refresh", mapOf("refreshToken" to refresh)).andReturn().response.status
            }
          }.map { it.get() }
      assertTrue(results.count { it == 200 } <= 1, "statuses: $results")
    } finally {
      pool.shutdown()
    }
  }

  @Test
  fun `multi-byte passwords over 72 bytes are rejected`() {
    val long = "é".repeat(40) // 40 chars, 80 bytes
    postJson("/api/auth/register", mapOf("email" to email(), "password" to long)).andExpect(status().isBadRequest)
  }
}
