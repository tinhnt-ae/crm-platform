package com.crmplatform.audit

import com.crmplatform.IntegrationTest
import com.crmplatform.activity.ActivityClient
import com.crmplatform.contact.ContactClient
import com.crmplatform.customer.CustomerClient
import com.crmplatform.deal.DealClient
import com.crmplatform.lead.LeadClient
import com.crmplatform.support.TicketClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.time.Instant
import kotlin.test.assertEquals
import kotlin.test.assertTrue

/** Recording for the modules AuditApiTests does not cover, repeat archives and ordering (TC-01, TC-11, TC-15). */
@IntegrationTest
@AutoConfigureMockMvc
class AuditCoverageTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val contacts = ContactClient(mvc)
  private val deals = DealClient(mvc)
  private val activities = ActivityClient(mvc)
  private val leads = LeadClient(mvc)
  private val tickets = TicketClient(mvc)
  private val audit = AuditClient(mvc)

  @Test
  fun `TC-01 contact create, update and archive are recorded with the changed fields`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val customer = customers.createId(owner.token, ws, "Initech")
    val id = contacts.createId(owner.token, ws, customer, "Pat")
    val renamed = mapOf("customerId" to customer.toString(), "name" to "Pat 2")
    contacts.update(owner.token, ws, id, renamed).andExpect(status().isOk)
    contacts.archive(owner.token, ws, id).andExpect(status().isNoContent)

    val items = audit.items(owner.token, ws, "?entityId=$id")

    assertEquals(listOf("CONTACT:ARCHIVED", "CONTACT:UPDATED", "CONTACT:CREATED"), items.pairs())
    assertEquals(listOf("name"), items[1]["changedFields"].values().map { it.asString() })
  }

  @Test
  fun `TC-01 deal create, update, stage move, repeat stage move and archive are recorded`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val customer = customers.createId(owner.token, ws, "Initech")
    val id = deals.createId(owner.token, ws, "Big", customer)
    val retitled = mapOf("title" to "Bigger", "customerId" to customer.toString())
    deals.update(owner.token, ws, id, retitled).andExpect(status().isOk)
    deals.stage(owner.token, ws, id, "WON").andExpect(status().isOk)
    deals.stage(owner.token, ws, id, "WON").andExpect(status().isOk)
    deals.archive(owner.token, ws, id).andExpect(status().isNoContent)

    val items = audit.items(owner.token, ws, "?entityId=$id")

    assertEquals(
      listOf("DEAL:ARCHIVED", "DEAL:STATUS_CHANGED", "DEAL:UPDATED", "DEAL:CREATED"),
      items.pairs(),
    )
    assertEquals(listOf("stage"), items[1]["changedFields"].values().map { it.asString() })
  }

  @Test
  fun `TC-01 activity create, update, complete, reopen and archive are recorded`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val id = activities.createId(owner.token, ws, "Call")
    activities.update(owner.token, ws, id, mapOf("type" to "TASK", "title" to "Call back")).andExpect(status().isOk)
    activities.complete(owner.token, ws, id).andExpect(status().isOk)
    activities.reopen(owner.token, ws, id).andExpect(status().isOk)
    activities.archive(owner.token, ws, id).andExpect(status().isNoContent)

    val items = audit.items(owner.token, ws, "?entityId=$id")

    assertEquals(
      listOf(
        "ACTIVITY:ARCHIVED",
        "ACTIVITY:STATUS_CHANGED",
        "ACTIVITY:STATUS_CHANGED",
        "ACTIVITY:UPDATED",
        "ACTIVITY:CREATED",
      ),
      items.pairs(),
    )
  }

  @Test
  fun `TC-01 archiving twice records one ARCHIVED entry per entity`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    val customer = customers.createId(owner.token, ws, "Initech")
    val ids =
      listOf(
        customer,
        contacts.createId(owner.token, ws, customer, "Pat"),
        leads.createId(owner.token, ws, "Lee"),
        deals.createId(owner.token, ws, "Big", customer),
        activities.createId(owner.token, ws, "Call"),
        tickets.createId(owner.token, ws, "Broken", customer),
      )
    repeat(2) {
      customers.archive(owner.token, ws, ids[0]).andExpect(status().isNoContent)
      contacts.archive(owner.token, ws, ids[1]).andExpect(status().isNoContent)
      leads.archive(owner.token, ws, ids[2]).andExpect(status().isNoContent)
      deals.archive(owner.token, ws, ids[3]).andExpect(status().isNoContent)
      activities.archive(owner.token, ws, ids[4]).andExpect(status().isNoContent)
      tickets.archive(owner.token, ws, ids[5]).andExpect(status().isNoContent)
    }

    for (id in ids) {
      val archived = audit.items(owner.token, ws, "?entityId=$id&action=ARCHIVED")
      assertEquals(1, archived.size(), "entity $id")
    }
  }

  @Test
  fun `TC-11 entries come newest first`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Acme")
    repeat(4) { customers.createId(owner.token, ws, "C$it") }

    val times = audit.items(owner.token, ws).values().map { Instant.parse(it["occurredAt"].asString()) }

    assertEquals(4, times.size)
    assertTrue(times.zipWithNext().all { (a, b) -> !a.isBefore(b) }, "$times")
  }
}
