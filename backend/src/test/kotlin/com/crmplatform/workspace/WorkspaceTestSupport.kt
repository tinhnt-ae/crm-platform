package com.crmplatform.workspace

import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.json.JsonMapper
import java.util.UUID

class TestUser(
  val id: UUID,
  val email: String,
  val token: String,
)

/** Registers users through the real API and calls the workspace endpoints as them. */
class WorkspaceClient(
  private val mvc: MockMvc,
) {
  val json = JsonMapper()
  private val password = "correct-horse-battery"

  fun newUser(): TestUser {
    val email = "ws-${UUID.randomUUID()}@example.com"
    val body = mapOf("email" to email, "password" to password)
    val registered =
      mvc
        .perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content(payload(body)))
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    val login =
      mvc
        .perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(payload(body)))
        .andExpect(status().isOk)
        .andReturn()
        .response.contentAsString
    return TestUser(
      UUID.fromString(json.readTree(registered)["id"].asString()),
      email,
      json.readTree(login)["accessToken"].asString(),
    )
  }

  private fun bearer(token: String?) = token?.let { "Bearer $it" }

  private fun authorized(
    builder: MockHttpServletRequestBuilder,
    token: String?,
  ) = builder.apply { bearer(token)?.let { header("Authorization", it) } }

  private fun payload(body: Map<String, String>) = json.writeValueAsString(body)

  fun create(
    token: String?,
    name: String?,
  ): ResultActions =
    mvc.perform(
      post("/api/workspaces")
        .contentType(MediaType.APPLICATION_JSON)
        .apply {
          bearer(token)?.let { header("Authorization", it) }
        }.content(json.writeValueAsString(if (name == null) emptyMap<String, String>() else mapOf("name" to name))),
    )

  fun list(token: String?): ResultActions = mvc.perform(authorized(get("/api/workspaces"), token))

  fun get(
    token: String?,
    id: String,
  ): ResultActions = mvc.perform(authorized(get("/api/workspaces/$id"), token))

  fun rename(
    token: String?,
    id: String,
    name: String?,
  ): ResultActions =
    mvc.perform(
      patch("/api/workspaces/$id")
        .contentType(MediaType.APPLICATION_JSON)
        .apply {
          bearer(token)?.let { header("Authorization", it) }
        }.content(json.writeValueAsString(if (name == null) emptyMap<String, String>() else mapOf("name" to name))),
    )

  fun createId(
    token: String,
    name: String,
  ): UUID {
    val body =
      create(token, name)
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    return UUID.fromString(json.readTree(body)["id"].asString())
  }
}
