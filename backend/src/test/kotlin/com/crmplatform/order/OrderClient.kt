package com.crmplatform.order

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

/** Calls the order endpoints as a given user. */
class OrderClient(
  private val mvc: MockMvc,
) {
  val json = JsonMapper()

  private fun base(workspaceId: Any) = "/api/workspaces/$workspaceId/orders"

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

  fun summary(
    token: String?,
    workspaceId: Any,
  ): ResultActions = mvc.perform(withToken(get(base(workspaceId) + "/summary"), token))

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

  fun archive(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions = mvc.perform(withToken(delete("${base(workspaceId)}/$id"), token))

  /** Creates a DRAFT order and returns its id. */
  fun createId(
    token: String,
    workspaceId: Any,
    customerId: Any?,
    vararg extra: Pair<String, Any?>,
  ): UUID {
    val body =
      create(token, workspaceId, mapOf("customerId" to customerId?.toString(), "items" to listOf(item())) + extra)
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    return UUID.fromString(json.readTree(body)["id"].asString())
  }

  companion object {
    fun item(
      name: String = "Widget",
      quantity: Any? = 1,
      unitPrice: Any? = "10.00",
    ): Map<String, Any?> = mapOf("productName" to name, "quantity" to quantity, "unitPrice" to unitPrice)
  }
}
