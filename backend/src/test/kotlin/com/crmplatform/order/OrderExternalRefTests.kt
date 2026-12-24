package com.crmplatform.order

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.CustomerClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertEquals

/** TC-11: the client's own reference on an order. */
@IntegrationTest
@AutoConfigureMockMvc
class OrderExternalRefTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val api = OrderClient(mvc)
  private val ref = "paperora:co-dau:3f9a1c2e"

  private lateinit var token: String
  private lateinit var ws: UUID
  private lateinit var customer: UUID

  @BeforeEach
  fun setUp() {
    token = workspaces.newUser().token
    ws = workspaces.createId(token, "Studio")
    customer = customers.createId(token, ws, "Lan")
  }

  private fun ids(result: ResultActions): Set<String> =
    api.json
      .readTree(
        result
          .andExpect(status().isOk)
          .andReturn()
          .response.contentAsString,
      )["items"]
      .values()
      .map { it["id"].asString() }
      .toSet()

  @Test
  fun `TC-11 the reference is trimmed, stored and read back`() {
    val id = api.createId(token, ws, customer, "externalRef" to "  $ref ")
    api.get(token, ws, id).andExpect(jsonPath("$.externalRef").value(ref))

    val blank = api.createId(token, ws, customer, "externalRef" to "  ")
    api.get(token, ws, blank).andExpect(jsonPath("$.externalRef").isEmpty)
  }

  @Test
  fun `TC-11 the filter is exact, returns every order of a project and stays in the workspace`() {
    val picture = api.createId(token, ws, customer, "externalRef" to ref)
    val frame = api.createId(token, ws, customer, "externalRef" to ref)
    api.createId(token, ws, customer, "externalRef" to "${ref}0")
    api.createId(token, ws, customer)
    val other = workspaces.newUser().token
    val otherWs = workspaces.createId(other, "Other")
    val theirs = api.createId(other, otherWs, customers.createId(other, otherWs, "Hoa"), "externalRef" to ref)

    assertEquals(setOf("$picture", "$frame"), ids(api.list(token, ws, "?externalRef=$ref")))
    assertEquals(setOf("$theirs"), ids(api.list(other, otherWs, "?externalRef=$ref")))
    assertEquals(emptySet(), ids(api.list(token, ws, "?externalRef=paperora")))
    api
      .list(token, ws, "?externalRef=$ref&status=PAID")
      .andExpect(jsonPath("$.total").value(0))
      .andExpect(jsonPath("$.counts.draft").value(2))
    api.list(other, ws, "?externalRef=$ref").andExpect(status().isNotFound)
  }

  @Test
  fun `TC-11 a PUT keeps the reference, whether it omits, changes or oversizes it`() {
    val id = api.createId(token, ws, customer, "externalRef" to ref)
    val body = mapOf("customerId" to customer.toString(), "items" to listOf(OrderClient.item("Frame")))
    listOf(body, body + ("externalRef" to "other"), body + ("externalRef" to "x".repeat(201))).forEach {
      api
        .update(token, ws, id, it)
        .andExpect(status().isOk)
        .andExpect(jsonPath("$.externalRef").value(ref))
    }
    api.get(token, ws, id).andExpect(jsonPath("$.externalRef").value(ref))
  }

  @Test
  fun `TC-11 the reference has at most 200 characters`() {
    api.createId(token, ws, customer, "externalRef" to "x".repeat(200))
    val tooLong = "x".repeat(201)
    val body = mapOf("customerId" to customer.toString(), "items" to listOf(OrderClient.item()))
    api.create(token, ws, body + ("externalRef" to tooLong)).andExpect(status().isBadRequest)
    api.list(token, ws, "?externalRef=$tooLong").andExpect(status().isBadRequest)
  }
}
