package com.crmplatform.idempotency

import org.springframework.http.MediaType
import org.springframework.mock.web.MockHttpServletResponse
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper
import java.util.UUID

/** Posts to any create endpoint of a workspace, with or without an Idempotency-Key. */
class KeyedClient(
  private val mvc: MockMvc,
) {
  private val json = JsonMapper()

  fun post(
    token: String,
    workspaceId: Any,
    path: String,
    body: Map<String, Any?>,
    key: String?,
    credential: String = "Authorization",
  ): MockHttpServletResponse {
    val request =
      post("/api/workspaces/$workspaceId/$path")
        .contentType(MediaType.APPLICATION_JSON)
        .content(json.writeValueAsString(body))
        .header(credential, if (credential == "Authorization") "Bearer $token" else token)
    key?.let { request.header("Idempotency-Key", it) }
    return mvc.perform(request).andReturn().response
  }

  fun read(response: MockHttpServletResponse): JsonNode = json.readTree(response.contentAsString)

  fun id(response: MockHttpServletResponse): UUID = UUID.fromString(read(response)["id"].asString())

  fun error(response: MockHttpServletResponse): String = read(response)["error"].asString()
}

fun MockHttpServletResponse.replayed(): String? = getHeader("Idempotency-Replayed")
