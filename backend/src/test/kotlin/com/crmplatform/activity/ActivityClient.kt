package com.crmplatform.activity

import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.json.JsonMapper
import java.util.UUID

/** Calls the activity endpoints as a given user. */
class ActivityClient(
  private val mvc: MockMvc,
) {
  val json = JsonMapper()

  private fun base(workspaceId: Any) = "/api/workspaces/$workspaceId/activities"

  private fun withToken(
    request: MockHttpServletRequestBuilder,
    token: String?,
  ) = request.apply { token?.let { header("Authorization", "Bearer $it") } }

  private fun withBody(
    request: MockHttpServletRequestBuilder,
    token: String?,
    body: Map<String, Any?>,
  ) = withToken(request, token).contentType(MediaType.APPLICATION_JSON).content(json.writeValueAsString(body))

  fun list(
    token: String?,
    workspaceId: Any,
    query: String = "",
  ): ResultActions = mvc.perform(withToken(get(base(workspaceId) + query), token))

  fun get(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(get("${base(workspaceId)}/$id"), token))

  fun create(
    token: String?,
    workspaceId: Any,
    body: Map<String, Any?>,
  ): ResultActions = mvc.perform(withBody(post(base(workspaceId)), token, body))

  fun update(
    token: String?,
    workspaceId: Any,
    id: Any,
    body: Map<String, Any?>,
  ): ResultActions = mvc.perform(withBody(put("${base(workspaceId)}/$id"), token, body))

  fun complete(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(post("${base(workspaceId)}/$id/complete"), token))

  fun reopen(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(post("${base(workspaceId)}/$id/reopen"), token))

  fun archive(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(delete("${base(workspaceId)}/$id"), token))

  fun createId(
    token: String,
    workspaceId: Any,
    title: String,
    vararg extra: Pair<String, Any?>,
  ): UUID {
    val body =
      create(token, workspaceId, mapOf("type" to "TASK", "title" to title) + extra)
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    return UUID.fromString(json.readTree(body)["id"].asString())
  }
}
