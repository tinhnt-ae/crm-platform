package com.crmplatform.support

import org.springframework.http.MediaType
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import tools.jackson.databind.json.JsonMapper
import java.util.UUID

/** Calls the ticket endpoints as a given user. */
class TicketClient(
  private val mvc: MockMvc,
) {
  val json = JsonMapper()

  private fun base(workspaceId: Any) = "/api/workspaces/$workspaceId/tickets"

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

  fun status(
    token: String?,
    workspaceId: Any,
    id: Any,
    status: String?,
  ): ResultActions = mvc.perform(withBody(post("${base(workspaceId)}/$id/status"), token, mapOf("status" to status)))

  fun messages(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(get("${base(workspaceId)}/$id/messages"), token))

  fun addMessage(
    token: String?,
    workspaceId: Any,
    id: Any,
    body: String?,
  ): ResultActions = mvc.perform(withBody(post("${base(workspaceId)}/$id/messages"), token, mapOf("body" to body)))

  /** Requests that must not exist: messages are append-only. */
  fun changeMessage(
    token: String?,
    workspaceId: Any,
    id: Any,
    messageId: Any,
    method: String,
  ): ResultActions {
    val url = "${base(workspaceId)}/$id/messages/$messageId"
    val request =
      when (method) {
        "DELETE" -> delete(url)
        "PATCH" -> patch(url)
        else -> put(url)
      }
    return mvc.perform(withBody(request, token, mapOf("body" to "edited")))
  }

  fun archive(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(delete("${base(workspaceId)}/$id"), token))

  fun createId(
    token: String,
    workspaceId: Any,
    subject: String,
    customerId: Any,
    vararg extra: Pair<String, Any?>,
  ): UUID {
    val body =
      create(token, workspaceId, mapOf("subject" to subject, "customerId" to customerId.toString()) + extra)
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    return UUID.fromString(json.readTree(body)["id"].asString())
  }
}
