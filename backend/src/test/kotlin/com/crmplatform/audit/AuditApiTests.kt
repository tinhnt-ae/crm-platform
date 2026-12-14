package com.crmplatform.audit

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.CustomerClient
import com.crmplatform.lead.LeadClient
import com.crmplatform.support.TicketClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Audit recording and the read endpoint (TC-01 to TC-11, TC-14, TC-16). */
@IntegrationTest
@AutoConfigureMockMvc
class AuditApiTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val leads = LeadClient(mvc)
  private val tickets = TicketClient(mvc)
  private val audit = AuditClient(mvc)

  @Test
  fun `TC-01 create, update, no-op update and archive of a customer are recorded`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val id = customers.createId(owner.token, ws, "Initech")
    customers.update(owner.token, ws, id, mapOf("name" to "Initech 2")).andExpect(status().isOk)
    customers.update(owner.token, ws, id, mapOf("name" to "Initech 2")).andExpect(status().isOk)
    customers.archive(owner.token, ws, id).andExpect(status().isNoContent)

    val items = audit.items(owner.token, ws, "?entityId=$id")

    assertEquals(listOf("CUSTOMER:ARCHIVED", "CUSTOMER:UPDATED", "CUSTOMER:CREATED"), items.pairs())
    assertEquals(listOf("name"), items[1]["changedFields"].values().map { it.asString() })
    assertEquals(owner.id.toString(), items[0]["actorUserId"].asString())
    assertEquals(owner.email, items[0]["actorEmail"].asString())
  }

  @Test
  fun `TC-02 a ticket status change and a message are recorded`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val customer = customers.createId(owner.token, ws, "Initech")
    val ticket = tickets.createId(owner.token, ws, "Broken", customer)
    tickets.status(owner.token, ws, ticket, "RESOLVED").andExpect(status().isOk)
    tickets.status(owner.token, ws, ticket, "RESOLVED").andExpect(status().isOk)
    tickets.addMessage(owner.token, ws, ticket, "hello").andExpect(status().isCreated)

    val items = audit.items(owner.token, ws, "?entityId=$ticket")

    assertEquals(listOf("TICKET:TICKET_MESSAGE_ADDED", "TICKET:STATUS_CHANGED", "TICKET:CREATED"), items.pairs())
    assertEquals(listOf("status"), items[1]["changedFields"].values().map { it.asString() })
  }

  @Test
  fun `TC-03 adding, re-roling and removing a member are recorded`() {
    val owner = workspaces.newUser()
    val member = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    workspaces.join(owner, ws, member, "SALES")
    workspaces.changeRole(owner.token, ws.toString(), member.id.toString(), "SUPPORT").andExpect(status().isOk)
    workspaces.removeMember(owner.token, ws.toString(), member.id.toString()).andExpect(status().isNoContent)

    val items = audit.items(owner.token, ws, "?entityType=MEMBER&entityId=${member.id}")

    assertEquals(listOf("MEMBER:MEMBER_REMOVED", "MEMBER:MEMBER_ROLE_CHANGED", "MEMBER:MEMBER_ADDED"), items.pairs())
  }

  @Test
  fun `TC-04 converting a lead records the lead, the customer and the contact`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val lead = leads.createId(owner.token, ws, "Pat", "company" to "Globex")
    leads.convert(owner.token, ws, lead).andExpect(status().isOk)

    val pairs = audit.items(owner.token, ws).pairs()

    assertTrue("LEAD:CONVERTED" in pairs && "CUSTOMER:CREATED" in pairs && "CONTACT:CREATED" in pairs, "$pairs")
  }

  @Test
  fun `TC-05 TC-07 only Owner and Admin may read, outsiders get 404`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    for (role in listOf("ADMIN", "SALES", "SUPPORT", "VIEWER")) {
      val user = workspaces.newUser()
      workspaces.join(owner, ws, user, role)
      val expected = if (role == "ADMIN") status().isOk else status().isForbidden
      audit.list(user.token, ws).andExpect(expected)
    }
    audit.list(owner.token, ws).andExpect(status().isOk)
    audit.list(workspaces.newUser().token, ws).andExpect(status().isNotFound)
    audit.list(owner.token, UUID.randomUUID()).andExpect(status().isNotFound)
    audit.list(null, ws).andExpect(status().isUnauthorized)
  }

  @Test
  fun `TC-06 a refused or invalid mutation records nothing`() {
    val owner = workspaces.newUser()
    val viewer = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    workspaces.join(owner, ws, viewer, "VIEWER")
    val before = audit.items(owner.token, ws).size()

    customers.create(viewer.token, ws, mapOf("name" to "Nope")).andExpect(status().isForbidden)
    customers.create(owner.token, ws, mapOf("name" to "")).andExpect(status().isBadRequest)
    customers.archive(owner.token, ws, UUID.randomUUID()).andExpect(status().isNotFound)

    assertEquals(before, audit.items(owner.token, ws).size())
  }

  @Test
  fun `TC-08 entries cannot be changed or deleted through the API`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    for (method in listOf("PUT", "PATCH", "DELETE")) {
      audit.mutate(owner.token, ws, method).andExpect(status().isMethodNotAllowed)
    }
  }

  @Test
  fun `TC-09 TC-10 paging, bounds and date range are validated`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    audit.list(owner.token, ws, "?page=0&size=100").andExpect(status().isOk)
    audit.list(owner.token, ws, "?size=101").andExpect(status().isBadRequest)
    audit.list(owner.token, ws, "?page=-1").andExpect(status().isBadRequest)
    audit
      .list(owner.token, ws, "?occurredFrom=2030-01-02T00:00:00Z&occurredTo=2030-01-01T00:00:00Z")
      .andExpect(status().isBadRequest)
    audit
      .list(owner.token, ws, "?occurredFrom=2030-01-01T00:00:00Z&occurredTo=2030-01-01T00:00:00Z")
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.total").value(0))
  }

  @Test
  fun `TC-11 filters narrow the result and pages do not repeat entries`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val ids = (1..5).map { customers.createId(owner.token, ws, "C$it") }
    customers.archive(owner.token, ws, ids[0]).andExpect(status().isNoContent)

    audit.list(owner.token, ws, "?action=ARCHIVED").andExpect(jsonPath("$.total").value(1))
    audit.list(owner.token, ws, "?entityType=CUSTOMER&action=CREATED").andExpect(jsonPath("$.total").value(5))
    audit.list(owner.token, ws, "?actorUserId=${owner.id}").andExpect(jsonPath("$.total").value(6))
    audit.list(owner.token, ws, "?actorUserId=${UUID.randomUUID()}").andExpect(jsonPath("$.total").value(0))
    audit.list(owner.token, ws, "?occurredFrom=2000-01-01T00:00:00Z").andExpect(jsonPath("$.total").value(6))
    audit.list(owner.token, ws, "?occurredTo=2000-01-01T00:00:00Z").andExpect(jsonPath("$.total").value(0))

    val pages = (0..2).map { page -> audit.items(owner.token, ws, "?size=2&page=$page") }
    val seen = pages.flatMap { items -> items.values().map { it["id"].asString() } }
    assertEquals(6, seen.size)
    assertEquals(6, seen.toSet().size)
  }

  @Test
  fun `TC-16 another workspace's entries never appear, even filtered by their entity id`() {
    val alice = workspaces.newUser()
    val bob = workspaces.newUser()
    val aliceWs = workspaces.createId(alice.token, "Alice")
    val bobWs = workspaces.createId(bob.token, "Bob")
    val secret = customers.createId(alice.token, aliceWs, "Secret")
    customers.createId(bob.token, bobWs, "Mine")

    audit.list(bob.token, bobWs, "?entityId=$secret").andExpect(jsonPath("$.total").value(0))
    audit.list(bob.token, bobWs).andExpect(jsonPath("$.total").value(1))
    audit.list(bob.token, aliceWs).andExpect(status().isNotFound)
  }

  @Test
  fun `TC-14 an entry whose actor left still lists with its actor id`() {
    val owner = workspaces.newUser()
    val member = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    workspaces.join(owner, ws, member, "SALES")
    val id = customers.createId(member.token, ws, "ByMember")
    workspaces.removeMember(owner.token, ws.toString(), member.id.toString()).andExpect(status().isNoContent)

    val entry = audit.items(owner.token, ws, "?entityId=$id")[0]

    assertEquals(member.id.toString(), entry["actorUserId"].asString())
  }
}
