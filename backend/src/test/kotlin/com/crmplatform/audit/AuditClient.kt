package com.crmplatform.audit

import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import tools.jackson.databind.JsonNode
import tools.jackson.databind.json.JsonMapper

/** Calls the audit endpoint as a given user. */
class AuditClient(
  private val mvc: MockMvc,
) {
  private val json = JsonMapper()

  fun list(
    token: String?,
    workspaceId: Any,
    query: String = "",
  ): ResultActions {
    val request = get("/api/workspaces/$workspaceId/audit-logs$query")
    return mvc.perform(request.apply { token?.let { header("Authorization", "Bearer $it") } })
  }

  /** The entries of the first page, newest first. */
  fun items(
    token: String,
    workspaceId: Any,
    query: String = "",
  ): JsonNode = json.readTree(list(token, workspaceId, query).andReturn().response.contentAsString)["items"]

  fun mutate(
    token: String,
    workspaceId: Any,
    method: String,
  ): ResultActions {
    val url = "/api/workspaces/$workspaceId/audit-logs"
    val request =
      when (method) {
        "DELETE" -> delete(url)
        "PATCH" -> patch(url)
        else -> put(url)
      }
    return mvc.perform(request.header("Authorization", "Bearer $token"))
  }
}

fun JsonNode.pairs(): List<String> = values().map { "${it["entityType"].asString()}:${it["action"].asString()}" }
