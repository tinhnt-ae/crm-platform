package com.crmplatform.workspace

import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.util.UUID

class IssuedKey(
  val id: UUID,
  val secret: String,
)

/** Manages keys as a user (bearer token) and calls any route with a key (X-Api-Key). */
class ApiKeyClient(
  private val mvc: MockMvc,
) {
  val json = JsonMapper()

  private fun base(workspaceId: Any) = "/api/workspaces/$workspaceId/api-keys"

  private fun bearer(
    request: MockHttpServletRequestBuilder,
    token: String?,
  ) = request.apply { token?.let { header("Authorization", "Bearer $it") } }

  fun list(
    token: String?,
    workspaceId: Any,
  ): ResultActions = mvc.perform(bearer(get(base(workspaceId)), token))

  fun create(
    token: String?,
    workspaceId: Any,
    body: Map<String, String?>,
  ): ResultActions =
    mvc.perform(
      bearer(post(base(workspaceId)), token)
        .contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(body)),
    )

  fun revoke(
    token: String?,
    workspaceId: Any,
    keyId: Any,
  ): ResultActions = mvc.perform(bearer(delete("${base(workspaceId)}/$keyId"), token))

  fun issue(
    token: String,
    workspaceId: Any,
    role: String = "SALES",
    name: String = "Studio",
  ): IssuedKey {
    val body =
      create(token, workspaceId, mapOf("name" to name, "role" to role))
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    val node = json.readTree(body)
    return IssuedKey(UUID.fromString(node["id"].asString()), node["key"].asString())
  }

  /** Any request with the key; a JSON body when [body] is given. */
  fun call(
    key: String?,
    method: String,
    path: String,
    body: Any? = null,
    bearerToken: String? = null,
  ): ResultActions {
    val request =
      when (method) {
        "GET" -> get(path)
        "POST" -> post(path)
        "PUT" -> put(path)
        "DELETE" -> delete(path)
        else -> error("unsupported method $method")
      }
    key?.let { request.header("X-Api-Key", it) }
    bearer(request, bearerToken)
    body?.let { request.contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(it)) }
    return mvc.perform(request)
  }

  fun read(result: ResultActions): JsonNode = json.readTree(result.andReturn().response.contentAsString)
}
