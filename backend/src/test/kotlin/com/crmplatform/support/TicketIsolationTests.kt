package com.crmplatform.support

import com.crmplatform.IntegrationTest
import com.crmplatform.contact.ContactClient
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

/** Workspace isolation for tickets (TC-03, TC-14). */
@IntegrationTest
@AutoConfigureMockMvc
class TicketIsolationTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val contacts = ContactClient(mvc)
  private val api = TicketClient(mvc)

  @Test
  fun `TC-14 a ticket from another workspace is never read, changed, discussed, archived or counted`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-cust")
    val secret = api.createId(alice.token, aliceWs, "Same subject", aliceCustomer)
    api.addMessage(alice.token, aliceWs, secret, "private").andExpect(status().isCreated)
    api.createId(bob.token, bobWs, "Same subject", bobCustomer)
    val hijack = mapOf<String, Any?>("subject" to "Hijacked", "customerId" to bobCustomer.toString())

    api.get(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.messages(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.addMessage(bob.token, bobWs, secret, "intrusion").andExpect(status().isNotFound)
    api.update(bob.token, bobWs, secret, hijack).andExpect(status().isNotFound)
    api.status(bob.token, bobWs, secret, "CLOSED").andExpect(status().isNotFound)
    api.archive(bob.token, bobWs, secret).andExpect(status().isNotFound)

    api.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.counts.all").value(1))
    api.list(bob.token, bobWs, "?customerId=$aliceCustomer").andExpect(jsonPath("$.total").value(0))
    api
      .get(alice.token, aliceWs, secret)
      .andExpect(jsonPath("$.subject").value("Same subject"))
      .andExpect(jsonPath("$.status").value("OPEN"))
    api.messages(alice.token, aliceWs, secret).andExpect(jsonPath("$.length()").value(1))
  }

  @Test
  fun `TC-03 customer, contact and assignee of another workspace are refused`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val aliceContact = contacts.createId(alice.token, aliceWs, aliceCustomer, "A-contact")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-cust")

    fun create(vararg extra: Pair<String, Any?>) =
      api.create(
        bob.token,
        bobWs,
        mapOf<String, Any?>("subject" to "T", "customerId" to bobCustomer.toString()) + extra,
      )

    api
      .create(bob.token, bobWs, mapOf("subject" to "T", "customerId" to aliceCustomer.toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("customer_not_found"))
    create("contactId" to aliceContact.toString()).andExpect(status().isNotFound)
    create("assigneeId" to alice.id.toString())
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("assignee_not_found"))
    api.list(bob.token, bobWs, "?assigneeId=${alice.id}").andExpect(jsonPath("$.total").value(0))
    api.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(0))
  }

  @Test
  fun `TC-13 a non-member and an unknown workspace get the same 404 on every endpoint`() {
    val alice = workspaces.newUser()
    val mallory = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val customer = customers.createId(alice.token, aliceWs, "A-cust")
    val ticket = api.createId(alice.token, aliceWs, "Secret", customer)
    val unknown = UUID.randomUUID()
    val body = mapOf<String, Any?>("subject" to "X", "customerId" to customer.toString())

    fun bodies(workspace: UUID): List<String> =
      listOf(
        api.list(mallory.token, workspace),
        api.get(mallory.token, workspace, ticket),
        api.messages(mallory.token, workspace, ticket),
        api.create(mallory.token, workspace, body),
        api.update(mallory.token, workspace, ticket, body),
        api.status(mallory.token, workspace, ticket, "CLOSED"),
        api.addMessage(mallory.token, workspace, ticket, "hi"),
        api.archive(mallory.token, workspace, ticket),
      ).map {
        it
          .andExpect(status().isNotFound)
          .andReturn()
          .response.contentAsString
      }

    assertEquals(bodies(unknown), bodies(aliceWs))
    api.get(alice.token, aliceWs, ticket).andExpect(jsonPath("$.subject").value("Secret"))
  }
}
