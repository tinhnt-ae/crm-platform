package com.crmplatform.lead

import com.crmplatform.IntegrationTest
import com.crmplatform.contact.ContactClient
import com.crmplatform.customer.CustomerClient
import com.crmplatform.customer.domain.CustomerFields
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import kotlin.test.assertEquals

/** Lead conversion (TC-20..TC-30). */
@IntegrationTest
@AutoConfigureMockMvc
class LeadConversionTests(
  @Autowired mvc: MockMvc,
  @Autowired private val customerStore: CustomerStore,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val api = LeadClient(mvc)
  private val customers = CustomerClient(mvc)
  private val contacts = ContactClient(mvc)

  @Test
  fun `TC-20 converting without a customer creates a customer and a contact and marks the lead`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val lead =
      api.createId(owner.token, ws, "Ann", "company" to "Blue Ltd", "email" to "ann@blue.com", "phone" to "123")
    api
      .convert(owner.token, ws, lead)
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.status").value("CONVERTED"))
      .andExpect(jsonPath("$.convertedAt").exists())
      .andExpect(jsonPath("$.convertedCustomerId").exists())
      .andExpect(jsonPath("$.convertedContactId").exists())
    customers
      .list(owner.token, ws)
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].name").value("Blue Ltd"))
      .andExpect(jsonPath("$.items[0].email").value("ann@blue.com"))
    contacts
      .list(owner.token, ws)
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].name").value("Ann"))
    api.list(owner.token, ws).andExpect(jsonPath("$.counts.converted").value(1))
  }

  @Test
  fun `TC-21 without a company the new customer takes the lead's name`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    api.convert(owner.token, ws, api.createId(owner.token, ws, "Solo Person")).andExpect(status().isOk)
    customers.list(owner.token, ws).andExpect(jsonPath("$.items[0].name").value("Solo Person"))
  }

  @Test
  fun `TC-22 converting into an existing customer adds only a contact`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val customer = customers.createId(owner.token, ws, "Globex")
    val lead = api.createId(owner.token, ws, "Ann")
    api
      .convert(owner.token, ws, lead, customer)
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.convertedCustomerId").value(customer.toString()))
    customers.list(owner.token, ws).andExpect(jsonPath("$.total").value(1))
    contacts.list(owner.token, ws, "?customerId=$customer").andExpect(jsonPath("$.total").value(1))
  }

  @Test
  fun `TC-23 a lead converts only once`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val lead = api.createId(owner.token, ws, "Ann")
    api.convert(owner.token, ws, lead).andExpect(status().isOk)
    api
      .convert(owner.token, ws, lead)
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("lead_already_converted"))
    customers.list(owner.token, ws).andExpect(jsonPath("$.total").value(1))
  }

  @Test
  fun `TC-24 a lost lead must be reopened before it converts`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val lead = api.createId(owner.token, ws, "Ann", "status" to "LOST")
    api.convert(owner.token, ws, lead).andExpect(status().isConflict).andExpect(jsonPath("$.error").value("lead_lost"))
    api
      .update(owner.token, ws, lead, mapOf("name" to "Ann", "source" to "WEBSITE", "status" to "QUALIFIED"))
      .andExpect(status().isOk)
    api.convert(owner.token, ws, lead).andExpect(status().isOk)
  }

  @Test
  fun `TC-25 a converted lead cannot be edited but can be archived, and CONVERTED cannot be set directly`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val lead = api.createId(owner.token, ws, "Ann")
    val edit = mapOf<String, String?>("name" to "Ann 2", "source" to "WEBSITE")
    api
      .update(owner.token, ws, lead, edit + ("status" to "CONVERTED"))
      .andExpect(status().isBadRequest)
    api.create(owner.token, ws, edit + ("status" to "CONVERTED")).andExpect(status().isBadRequest)
    api.convert(owner.token, ws, lead).andExpect(status().isOk)
    api
      .update(owner.token, ws, lead, edit)
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("lead_converted"))
    api.archive(owner.token, ws, lead).andExpect(status().isNoContent)
  }

  @Test
  fun `TC-26 viewers cannot convert, outsiders get 404, anonymous gets 401`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val viewer = workspaces.newUser().also { workspaces.join(owner, ws, it, "VIEWER") }
    val sales = workspaces.newUser().also { workspaces.join(owner, ws, it, "SALES") }
    val support = workspaces.newUser().also { workspaces.join(owner, ws, it, "SUPPORT") }
    val outsider = workspaces.newUser()
    val lead = api.createId(owner.token, ws, "Ann")
    api.convert(viewer.token, ws, lead).andExpect(status().isForbidden)
    api.convert(outsider.token, ws, lead).andExpect(status().isNotFound)
    api.convert(null, ws, lead).andExpect(status().isUnauthorized)
    api.convert(support.token, ws, lead).andExpect(status().isOk)
    api.convert(sales.token, ws, api.createId(owner.token, ws, "Bob")).andExpect(status().isOk)
  }

  @Test
  fun `TC-27 the target customer must be an active customer of the same workspace`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val foreign = customers.createId(bob.token, bobWs, "Bob Co")
    val archived = customers.createId(alice.token, aliceWs, "Old Co")
    customers.archive(alice.token, aliceWs, archived).andExpect(status().isNoContent)
    val lead = api.createId(alice.token, aliceWs, "Ann")
    api.convert(alice.token, aliceWs, lead, foreign).andExpect(status().isNotFound)
    api.convert(alice.token, aliceWs, lead, archived).andExpect(status().isConflict)
    api.get(alice.token, aliceWs, lead).andExpect(jsonPath("$.status").value("NEW"))
    contacts.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(0))
  }

  @Test
  fun `TC-28 a lead of another workspace cannot be converted`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val lead = api.createId(alice.token, aliceWs, "Secret")
    api.convert(bob.token, bobWs, lead).andExpect(status().isNotFound)
    api.get(alice.token, aliceWs, lead).andExpect(jsonPath("$.status").value("NEW"))
  }

  @Test
  fun `TC-29 at the customer limit a new-customer conversion fails and changes nothing`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    repeat(100) { customerStore.insert(ws, CustomerFields("Seed $it", null, null, null, null)) }
    val lead = api.createId(owner.token, ws, "Ann")
    api
      .convert(owner.token, ws, lead)
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("customer_limit_reached"))
    api.get(owner.token, ws, lead).andExpect(jsonPath("$.status").value("NEW"))
    contacts.list(owner.token, ws).andExpect(jsonPath("$.total").value(0))
    assertEquals(100, customerStore.countActive(ws))
  }

  @Test
  fun `TC-30 at the customer limit a conversion into an existing customer still works`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    repeat(99) { customerStore.insert(ws, CustomerFields("Seed $it", null, null, null, null)) }
    val existing = customers.createId(owner.token, ws, "Existing")
    api.convert(owner.token, ws, api.createId(owner.token, ws, "Ann"), existing).andExpect(status().isOk)
  }
}
