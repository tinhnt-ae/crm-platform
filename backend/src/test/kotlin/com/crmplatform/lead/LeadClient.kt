package com.crmplatform.lead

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

/** Calls the lead endpoints as a given user. */
class LeadClient(
  private val mvc: MockMvc,
) {
  val json = JsonMapper()

  private fun base(workspaceId: Any) = "/api/workspaces/$workspaceId/leads"

  private fun withToken(
    request: MockHttpServletRequestBuilder,
    token: String?,
  ) = request.apply { token?.let { header("Authorization", "Bearer $it") } }

  fun list(
    token: String?,
    workspaceId: Any,
    query: String = "",
  ): ResultActions {
    val request = get(base(workspaceId) + query)
    return mvc.perform(withToken(request, token))
  }

  fun get(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions {
    val request = get("${base(workspaceId)}/$id")
    return mvc.perform(withToken(request, token))
  }

  fun create(
    token: String?,
    workspaceId: Any,
    body: Map<String, String?>,
  ): ResultActions =
    mvc.perform(
      post(base(workspaceId))
        .contentType(MediaType.APPLICATION_JSON)
        .apply { token?.let { header("Authorization", "Bearer $it") } }
        .content(json.writeValueAsString(body)),
    )

  fun update(
    token: String?,
    workspaceId: Any,
    id: Any,
    body: Map<String, String?>,
  ): ResultActions =
    mvc.perform(
      put("${base(workspaceId)}/$id")
        .contentType(MediaType.APPLICATION_JSON)
        .apply { token?.let { header("Authorization", "Bearer $it") } }
        .content(json.writeValueAsString(body)),
    )

  fun convert(
    token: String?,
    workspaceId: Any,
    id: Any,
    customerId: Any? = null,
  ): ResultActions =
    mvc.perform(
      post("${base(workspaceId)}/$id/convert")
        .contentType(MediaType.APPLICATION_JSON)
        .apply { token?.let { header("Authorization", "Bearer $it") } }
        .content(json.writeValueAsString(mapOf("customerId" to customerId?.toString()))),
    )

  fun archive(
    token: String?,
    workspaceId: Any,
    id: Any,
  ): ResultActions {
    val request = delete("${base(workspaceId)}/$id")
    return mvc.perform(withToken(request, token))
  }

  fun createId(
    token: String,
    workspaceId: Any,
    name: String,
    vararg extra: Pair<String, String?>,
  ): UUID {
    val body =
      create(token, workspaceId, mapOf<String, String?>("name" to name, "source" to "WEBSITE") + extra)
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    return UUID.fromString(json.readTree(body)["id"].asString())
  }
}
