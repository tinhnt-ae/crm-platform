package com.crmplatform.activity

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

/** Workspace isolation for activities (TC-15, TC-16). */
@IntegrationTest
@AutoConfigureMockMvc
class ActivityIsolationTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val contacts = ContactClient(mvc)
  private val leads = LeadClient(mvc)
  private val api = ActivityClient(mvc)

  @Test
  fun `TC-15 an activity from another workspace is never read, changed, completed, archived or counted`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val secret = api.createId(alice.token, aliceWs, "Same title")
    api.createId(bob.token, bobWs, "Same title")
    val hijack = mapOf<String, Any?>("type" to "TASK", "title" to "Hijacked")

    api.get(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.update(bob.token, bobWs, secret, hijack).andExpect(status().isNotFound)
    api.complete(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.reopen(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.archive(bob.token, bobWs, secret).andExpect(status().isNotFound)
    api.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.counts.all").value(1))
    api.list(bob.token, aliceWs).andExpect(status().isNotFound)
    api.get(alice.token, aliceWs, secret).andExpect(jsonPath("$.title").value("Same title"))
  }

  @Test
  fun `TC-16 customer, contact, lead and assignee of another workspace are refused`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val aliceCustomer = customers.createId(alice.token, aliceWs, "A-cust")
    val aliceContact = contacts.createId(alice.token, aliceWs, aliceCustomer, "A-contact")
    val aliceLead = leads.createId(alice.token, aliceWs, "A-lead")

    fun create(vararg extra: Pair<String, Any?>) =
      api.create(bob.token, bobWs, mapOf<String, Any?>("type" to "CALL", "title" to "X") + extra)

    create("customerId" to aliceCustomer.toString()).andExpect(status().isNotFound)
    create("contactId" to aliceContact.toString()).andExpect(status().isNotFound)
    create("leadId" to aliceLead.toString()).andExpect(status().isNotFound)
    create("assigneeId" to alice.id.toString()).andExpect(status().isNotFound)
    api.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(0))
  }
}
