package com.crmplatform.contact

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.CustomerClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertEquals

/** Workspace isolation for contacts (TC-05, TC-13). */
@IntegrationTest
@AutoConfigureMockMvc
class ContactIsolationTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val api = ContactClient(mvc)

  @Test
  fun `TC-13 a contact from another workspace is never read, changed, archived or listed`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-Corp")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-Corp")
    val secret = api.createId(alice.token, aliceWs, aliceCustomer, "Alice-secret")
    api.createId(bob.token, bobWs, bobCustomer, "Bob-own")
    val hijack = mapOf("customerId" to bobCustomer.toString(), "name" to "Hijacked")

    api.get(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.update(bob.token, bobWs, secret, hijack).andExpect(status().isNotFound)
    api.archive(bob.token, bobWs, secret).andExpect(status().isNotFound)

    val bobList =
      api
        .list(bob.token, bobWs)
        .andExpect(jsonPath("$.total").value(1))
        .andReturn()
        .response.contentAsString
    assertEquals(false, bobList.contains("Alice-secret"))
    api
      .list(bob.token, bobWs, "?customerId=$aliceCustomer&status=ALL")
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.total").value(0))

    api
      .get(alice.token, aliceWs, secret)
      .andExpect(jsonPath("$.name").value("Alice-secret"))
      .andExpect(jsonPath("$.status").value("ACTIVE"))
  }

  @Test
  fun `TC-05 a non-member and an unknown workspace get the same 404 on every endpoint`() {
    val alice = workspaces.newUser()
    val mallory = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val customer = customers.createId(alice.token, aliceWs, "A-Corp")
    val contact = api.createId(alice.token, aliceWs, customer, "Alice-secret")
    val unknown = UUID.randomUUID()
    val body = mapOf("customerId" to customer.toString(), "name" to "X")

    fun bodies(workspace: UUID): List<String> =
      listOf(
        api.list(mallory.token, workspace),
        api.get(mallory.token, workspace, contact),
        api.create(mallory.token, workspace, body),
        api.update(mallory.token, workspace, contact, body),
        api.archive(mallory.token, workspace, contact),
      ).map {
        it
          .andExpect(status().isNotFound)
          .andReturn()
          .response.contentAsString
      }

    assertEquals(bodies(unknown), bodies(aliceWs))
    api.get(alice.token, aliceWs, contact).andExpect(jsonPath("$.name").value("Alice-secret"))
  }
}
