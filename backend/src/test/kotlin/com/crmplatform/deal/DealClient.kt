package com.crmplatform.deal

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

/** Calls the deal endpoints as a given user. */
class DealClient(
  private val mvc: MockMvc,
) {
  val json = JsonMapper()

  private fun base(workspaceId: Any) = "/api/workspaces/$workspaceId/deals"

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

  fun board(
    token: String?,
    workspaceId: Any,
    query: String = "",
  ): ResultActions = mvc.perform(withToken(get(base(workspaceId) + "/board" + query), token))

  fun get(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(get("${base(workspaceId)}/$id"), token))

  fun history(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(get("${base(workspaceId)}/$id/stage-history"), token))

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

  fun stage(
    token: String?,
    workspaceId: Any,
    id: Any,
    stage: String?,
  ): ResultActions = mvc.perform(withBody(post("${base(workspaceId)}/$id/stage"), token, mapOf("stage" to stage)))

  fun archive(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(delete("${base(workspaceId)}/$id"), token))

  fun createId(
    token: String,
    workspaceId: Any,
    title: String,
    customerId: Any,
    vararg extra: Pair<String, Any?>,
  ): UUID {
    val body =
      create(token, workspaceId, mapOf("title" to title, "customerId" to customerId.toString()) + extra)
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    return UUID.fromString(json.readTree(body)["id"].asString())
  }
}
