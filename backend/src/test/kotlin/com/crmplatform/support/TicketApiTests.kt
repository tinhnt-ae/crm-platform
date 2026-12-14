package com.crmplatform.support

import com.crmplatform.IntegrationTest
import com.crmplatform.contact.ContactClient
import com.crmplatform.customer.CustomerClient
import com.crmplatform.workspace.TestUser
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertEquals

/** Ticket API: roles, validation, references, status, messages, list filters, archive (TC-01..TC-13, TC-15). */
@IntegrationTest
@AutoConfigureMockMvc
class TicketApiTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val contacts = ContactClient(mvc)
  private val api = TicketClient(mvc)

  private class Team(
    val workspaceId: UUID,
    val owner: TestUser,
    val admin: TestUser,
    val sales: TestUser,
    val support: TestUser,
    val viewer: TestUser,
    val customerId: UUID,
  )

  private fun team(): Team {
    val owner = workspaces.newUser()
    val id = workspaces.createId(owner.token, "Acme")
    val others =
      listOf("ADMIN", "SALES", "SUPPORT", "VIEWER").map { role ->
        workspaces.newUser().also { workspaces.join(owner, id, it, role) }
      }
    val customer = customers.createId(owner.token, id, "Larsson Home")
    return Team(id, owner, others[0], others[1], others[2], others[3], customer)
  }

  private fun body(
    t: Team,
    vararg extra: Pair<String, Any?>,
  ) = mapOf<String, Any?>("subject" to "Printer broken", "customerId" to t.customerId.toString()) + extra

  @Test
  fun `TC-01 a support member opens a ticket in OPEN with MEDIUM priority and everyone reads it`() {
    val t = team()
    val contact = contacts.createId(t.owner.token, t.workspaceId, t.customerId, "Emma Larsson")
    val created =
      api
        .create(
          t.support.token,
          t.workspaceId,
          body(
            t,
            "subject" to "  Printer broken  ",
            "description" to "Jams on page 2",
            "contactId" to contact.toString(),
            "assigneeId" to t.support.id.toString(),
            "status" to "CLOSED",
          ),
        ).andExpect(status().isCreated)
        .andExpect(jsonPath("$.subject").value("Printer broken"))
        .andExpect(jsonPath("$.status").value("OPEN"))
        .andExpect(jsonPath("$.priority").value("MEDIUM"))
        .andExpect(jsonPath("$.customerName").value("Larsson Home"))
        .andExpect(jsonPath("$.contactName").value("Emma Larsson"))
        .andExpect(jsonPath("$.assigneeEmail").value(t.support.email))
        .andExpect(jsonPath("$.resolvedAt").doesNotExist())
        .andReturn()
        .response.contentAsString
    val id = api.json.readTree(created)["id"].asString()
    api.get(t.viewer.token, t.workspaceId, id).andExpect(status().isOk).andExpect(jsonPath("$.id").value(id))
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(1))
  }

  @Test
  fun `TC-13 roles - viewer reads only, every other role writes, a stranger gets 404`() {
    val t = team()
    val ticket = api.createId(t.owner.token, t.workspaceId, "Seed", t.customerId)
    val stranger = workspaces.newUser()
    for (writer in listOf(t.owner, t.admin, t.sales, t.support)) {
      api.create(writer.token, t.workspaceId, body(t)).andExpect(status().isCreated)
      api.update(writer.token, t.workspaceId, ticket, body(t)).andExpect(status().isOk)
      api.status(writer.token, t.workspaceId, ticket, "WAITING").andExpect(status().isOk)
      api.addMessage(writer.token, t.workspaceId, ticket, "hi").andExpect(status().isCreated)
    }
    api.create(t.viewer.token, t.workspaceId, body(t)).andExpect(status().isForbidden)
    api.update(t.viewer.token, t.workspaceId, ticket, body(t)).andExpect(status().isForbidden)
    api.status(t.viewer.token, t.workspaceId, ticket, "OPEN").andExpect(status().isForbidden)
    api.addMessage(t.viewer.token, t.workspaceId, ticket, "hi").andExpect(status().isForbidden)
    api.archive(t.viewer.token, t.workspaceId, ticket).andExpect(status().isForbidden)
    api.list(t.viewer.token, t.workspaceId).andExpect(status().isOk)
    api.messages(t.viewer.token, t.workspaceId, ticket).andExpect(status().isOk)
    api.list(stranger.token, t.workspaceId).andExpect(status().isNotFound)
    api.list(null, t.workspaceId).andExpect(status().isUnauthorized)
    api.archive(t.admin.token, t.workspaceId, ticket).andExpect(status().isNoContent)
  }

  @Test
  fun `TC-03 TC-05 references must be active and in the workspace`() {
    val t = team()
    val other = customers.createId(t.owner.token, t.workspaceId, "Other")
    val otherContact = contacts.createId(t.owner.token, t.workspaceId, other, "Not theirs")
    val outsider = workspaces.newUser()
    api
      .create(t.support.token, t.workspaceId, body(t, "customerId" to UUID.randomUUID().toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("customer_not_found"))
    api
      .create(t.support.token, t.workspaceId, body(t, "contactId" to otherContact.toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("contact_not_found"))
    api
      .create(t.support.token, t.workspaceId, body(t, "assigneeId" to outsider.id.toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("assignee_not_found"))
    customers.archive(t.owner.token, t.workspaceId, other).andExpect(status().isNoContent)
    api
      .create(t.support.token, t.workspaceId, body(t, "customerId" to other.toString()))
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("customer_archived"))
    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(0))
  }

  @Test
  fun `TC-04 TC-06 subject, description and priority are validated`() {
    val t = team()

    fun create(vararg extra: Pair<String, Any?>) = api.create(t.support.token, t.workspaceId, body(t, *extra))
    create("subject" to "  ").andExpect(status().isBadRequest)
    create("subject" to "x".repeat(201)).andExpect(status().isBadRequest)
    create("subject" to "x".repeat(200)).andExpect(status().isCreated)
    create("description" to "x".repeat(10_001)).andExpect(status().isBadRequest)
    create("priority" to "NOW").andExpect(status().isBadRequest)
    create("priority" to "URGENT").andExpect(status().isCreated).andExpect(jsonPath("$.priority").value("URGENT"))
    api
      .create(t.support.token, t.workspaceId, mapOf("subject" to "No customer"))
      .andExpect(status().isBadRequest)
    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(2))
  }

  @Test
  fun `TC-02 TC-07 status changes stamp and clear resolved and closed timestamps`() {
    val t = team()
    val id = api.createId(t.support.token, t.workspaceId, "Flow", t.customerId)
    api.status(t.support.token, t.workspaceId, id, "IN_PROGRESS").andExpect(jsonPath("$.status").value("IN_PROGRESS"))
    api
      .status(t.support.token, t.workspaceId, id, "RESOLVED")
      .andExpect(jsonPath("$.resolvedAt").isNotEmpty)
      .andExpect(jsonPath("$.closedAt").doesNotExist())
    val closed =
      api
        .status(t.support.token, t.workspaceId, id, "CLOSED")
        .andExpect(jsonPath("$.resolvedAt").isNotEmpty)
        .andExpect(jsonPath("$.closedAt").isNotEmpty)
        .andReturn()
        .response.contentAsString
    val again =
      api
        .status(t.support.token, t.workspaceId, id, "CLOSED")
        .andExpect(status().isOk)
        .andReturn()
        .response.contentAsString
    assertEquals(api.json.readTree(closed)["closedAt"], api.json.readTree(again)["closedAt"])
    api
      .status(t.support.token, t.workspaceId, id, "OPEN")
      .andExpect(jsonPath("$.resolvedAt").doesNotExist())
      .andExpect(jsonPath("$.closedAt").doesNotExist())
    api.status(t.support.token, t.workspaceId, id, null).andExpect(status().isBadRequest)
    api.status(t.support.token, t.workspaceId, id, "DONE").andExpect(status().isBadRequest)
    api
      .update(t.support.token, t.workspaceId, id, body(t, "status" to "CLOSED"))
      .andExpect(jsonPath("$.status").value("OPEN"))
  }

  @Test
  fun `TC-02 TC-06 TC-08 TC-09 messages are append-only, ordered and refused on closed tickets`() {
    val t = team()
    val id = api.createId(t.support.token, t.workspaceId, "Thread", t.customerId)
    api
      .addMessage(t.support.token, t.workspaceId, id, "  first  ")
      .andExpect(status().isCreated)
      .andExpect(jsonPath("$.body").value("first"))
      .andExpect(jsonPath("$.authorEmail").value(t.support.email))
    val last =
      api
        .addMessage(
          t.sales.token,
          t.workspaceId,
          id,
          "x".repeat(5000),
        ).andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString
    api.addMessage(t.sales.token, t.workspaceId, id, "x".repeat(5001)).andExpect(status().isBadRequest)
    api.addMessage(t.sales.token, t.workspaceId, id, "   ").andExpect(status().isBadRequest)
    api
      .messages(t.viewer.token, t.workspaceId, id)
      .andExpect(jsonPath("$.length()").value(2))
      .andExpect(jsonPath("$[0].body").value("first"))
      .andExpect(jsonPath("$[1].authorEmail").value(t.sales.email))
    val messageId = api.json.readTree(last)["id"].asString()
    for (method in listOf("PUT", "PATCH", "DELETE")) {
      val code =
        api
          .changeMessage(t.owner.token, t.workspaceId, id, messageId, method)
          .andReturn()
          .response.status
      assert(code in listOf(404, 405)) { "$method returned $code" }
    }
    api.status(t.support.token, t.workspaceId, id, "CLOSED").andExpect(status().isOk)
    api
      .addMessage(t.support.token, t.workspaceId, id, "late")
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("ticket_closed"))
    api.messages(t.viewer.token, t.workspaceId, id).andExpect(jsonPath("$.length()").value(2))
    api.status(t.support.token, t.workspaceId, id, "OPEN").andExpect(status().isOk)
    api.addMessage(t.support.token, t.workspaceId, id, "after reopen").andExpect(status().isCreated)
  }

  @Test
  fun `TC-10 TC-11 list filters combine and counts ignore the status filter`() {
    val t = team()
    val a =
      api.createId(
        t.support.token,
        t.workspaceId,
        "Login broken",
        t.customerId,
        "priority" to "HIGH",
        "assigneeId" to t.sales.id.toString(),
      )
    api.createId(t.support.token, t.workspaceId, "Invoice question", t.customerId, "priority" to "LOW")
    val c = api.createId(t.support.token, t.workspaceId, "Login slow", t.customerId, "priority" to "HIGH")
    api.status(t.support.token, t.workspaceId, c, "RESOLVED").andExpect(status().isOk)
    val otherCustomer = customers.createId(t.owner.token, t.workspaceId, "Other")
    api.createId(t.support.token, t.workspaceId, "Elsewhere", otherCustomer)

    api
      .list(t.viewer.token, t.workspaceId, "?status=OPEN&priority=HIGH&assigneeId=${t.sales.id}&search=login")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].id").value(a.toString()))
    api
      .list(t.viewer.token, t.workspaceId, "?priority=HIGH")
      .andExpect(jsonPath("$.total").value(2))
      .andExpect(jsonPath("$.counts.open").value(1))
      .andExpect(jsonPath("$.counts.resolved").value(1))
      .andExpect(jsonPath("$.counts.all").value(2))
    api
      .list(t.viewer.token, t.workspaceId, "?status=RESOLVED&unassigned=true")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.counts.open").value(2))
    api.list(t.viewer.token, t.workspaceId, "?customerId=$otherCustomer").andExpect(jsonPath("$.total").value(1))
    api.list(t.viewer.token, t.workspaceId, "?search=100%25").andExpect(jsonPath("$.total").value(0))
    api
      .list(t.viewer.token, t.workspaceId, "?unassigned=true&assigneeId=${t.sales.id}")
      .andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?status=NOPE").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?size=101").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?page=9").andExpect(jsonPath("$.items.length()").value(0))
  }

  @Test
  fun `TC-12 an archived ticket disappears and takes no more writes`() {
    val t = team()
    val id = api.createId(t.support.token, t.workspaceId, "Gone", t.customerId)
    api.archive(t.support.token, t.workspaceId, id).andExpect(status().isNoContent)
    api.archive(t.support.token, t.workspaceId, id).andExpect(status().isNoContent)
    api.get(t.owner.token, t.workspaceId, id).andExpect(status().isNotFound)
    api.messages(t.owner.token, t.workspaceId, id).andExpect(status().isNotFound)
    api.update(t.owner.token, t.workspaceId, id, body(t)).andExpect(status().isNotFound)
    api.status(t.owner.token, t.workspaceId, id, "CLOSED").andExpect(status().isNotFound)
    api.addMessage(t.owner.token, t.workspaceId, id, "hi").andExpect(status().isNotFound)
    api
      .list(t.owner.token, t.workspaceId)
      .andExpect(jsonPath("$.total").value(0))
      .andExpect(jsonPath("$.counts.all").value(0))
  }

  @Test
  fun `TC-12 updating keeps unchanged references editable after the customer is archived`() {
    val t = team()
    val id = api.createId(t.support.token, t.workspaceId, "Old", t.customerId)
    customers.archive(t.owner.token, t.workspaceId, t.customerId).andExpect(status().isNoContent)
    api
      .update(t.support.token, t.workspaceId, id, body(t, "subject" to "Renamed", "priority" to "LOW"))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.subject").value("Renamed"))
      .andExpect(jsonPath("$.priority").value("LOW"))
    val fresh = customers.createId(t.owner.token, t.workspaceId, "Fresh")
    customers.archive(t.owner.token, t.workspaceId, fresh).andExpect(status().isNoContent)
    api
      .update(t.support.token, t.workspaceId, id, body(t, "customerId" to fresh.toString()))
      .andExpect(status().isConflict)
  }
}
