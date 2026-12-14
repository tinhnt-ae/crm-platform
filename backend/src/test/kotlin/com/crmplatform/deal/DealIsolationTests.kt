package com.crmplatform.deal

import com.crmplatform.IntegrationTest
import com.crmplatform.contact.ContactClient
import com.crmplatform.customer.CustomerClient
import com.crmplatform.lead.LeadClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertEquals

/** Workspace isolation for deals (TC-06, TC-14..TC-17). */
@IntegrationTest
@AutoConfigureMockMvc
class DealIsolationTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val contacts = ContactClient(mvc)
  private val leads = LeadClient(mvc)
  private val api = DealClient(mvc)

  @Test
  fun `TC-14 TC-17 a deal from another workspace is never read, changed, moved, archived or counted`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-cust")
    val secret = api.createId(alice.token, aliceWs, "Same title", aliceCustomer, "amount" to 5000)
    api.createId(bob.token, bobWs, "Same title", bobCustomer, "amount" to 1)
    val hijack = mapOf<String, Any?>("title" to "Hijacked", "customerId" to bobCustomer.toString())

    api.get(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.history(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.update(bob.token, bobWs, secret, hijack).andExpect(status().isNotFound)
    api.stage(bob.token, bobWs, secret, "WON").andExpect(status().isNotFound)
    api.archive(bob.token, bobWs, secret).andExpect(status().isNotFound)

    api.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.counts.all").value(1))
    api
      .board(bob.token, bobWs)
      .andExpect(jsonPath("$.openCount").value(1))
      .andExpect(jsonPath("$.openAmount").value(1.0))
      .andExpect(jsonPath("$.columns[0].total").value(1.0))
    api.list(bob.token, bobWs, "?customerId=$aliceCustomer").andExpect(jsonPath("$.total").value(0))
    api
      .get(alice.token, aliceWs, secret)
      .andExpect(jsonPath("$.title").value("Same title"))
      .andExpect(jsonPath("$.stage").value("PROSPECTING"))
  }

  @Test
  fun `TC-15 TC-16 customer, contact, lead and owner of another workspace are refused`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val aliceContact = contacts.createId(alice.token, aliceWs, aliceCustomer, "A-contact")
    val aliceLead = leads.createId(alice.token, aliceWs, "A-lead")
    val bobCustomer = customers.createId(bob.token, bobWs, "B-cust")

    fun create(vararg extra: Pair<String, Any?>) =
      api.create(bob.token, bobWs, mapOf<String, Any?>("title" to "D", "customerId" to bobCustomer.toString()) + extra)

    api
      .create(bob.token, bobWs, mapOf("title" to "D", "customerId" to aliceCustomer.toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("customer_not_found"))
    create("contactId" to aliceContact.toString()).andExpect(status().isNotFound)
    create(
      "leadId" to aliceLead.toString(),
    ).andExpect(status().isNotFound).andExpect(jsonPath("$.error").value("lead_not_found"))
    create(
      "ownerId" to alice.id.toString(),
    ).andExpect(status().isNotFound).andExpect(jsonPath("$.error").value("owner_not_found"))
    api.list(bob.token, bobWs, "?ownerId=${alice.id}").andExpect(jsonPath("$.total").value(0))
    api.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(0))
  }

  @Test
  fun `TC-06 a non-member and an unknown workspace get the same 404 on every endpoint`() {
    val alice = workspaces.newUser()
    val mallory = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val customer = customers.createId(alice.token, aliceWs, "A-cust")
    val deal = api.createId(alice.token, aliceWs, "Secret", customer)
    val unknown = UUID.randomUUID()
    val body = mapOf<String, Any?>("title" to "X", "customerId" to customer.toString())

    fun bodies(workspace: UUID): List<String> =
      listOf(
        api.list(mallory.token, workspace),
        api.board(mallory.token, workspace),
        api.get(mallory.token, workspace, deal),
        api.history(mallory.token, workspace, deal),
        api.create(mallory.token, workspace, body),
        api.update(mallory.token, workspace, deal, body),
        api.stage(mallory.token, workspace, deal, "WON"),
        api.archive(mallory.token, workspace, deal),
      ).map {
        it
          .andExpect(status().isNotFound)
          .andReturn()
          .response.contentAsString
      }

    assertEquals(bodies(unknown), bodies(aliceWs))
    api.get(alice.token, aliceWs, deal).andExpect(jsonPath("$.title").value("Secret"))
  }
}
