package com.crmplatform.activity

import com.crmplatform.IntegrationTest
import com.crmplatform.contact.ContactClient
import com.crmplatform.customer.CustomerClient
import com.crmplatform.lead.LeadClient
import com.crmplatform.workspace.TestUser
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.time.Instant
import java.time.temporal.ChronoUnit
import java.util.UUID

/** Activity API: roles, validation, references, completion, list filters and counts, archive (TC-01..TC-14). */
@IntegrationTest
@AutoConfigureMockMvc
class ActivityApiTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val contacts = ContactClient(mvc)
  private val leads = LeadClient(mvc)
  private val api = ActivityClient(mvc)

  private class Team(
    val workspaceId: UUID,
    val owner: TestUser,
    val sales: TestUser,
    val support: TestUser,
    val viewer: TestUser,
  )

  private fun team(): Team {
    val owner = workspaces.newUser()
    val id = workspaces.createId(owner.token, "Acme")
    val others =
      listOf("SALES", "SUPPORT", "VIEWER").map { role ->
        workspaces.newUser().also { workspaces.join(owner, id, it, role) }
      }
    return Team(id, owner, others[0], others[1], others[2])
  }

  private val base = mapOf<String, Any?>("type" to "TASK", "title" to "Call back")

  private fun body(vararg extra: Pair<String, Any?>) = base + extra

  @Test
  fun `TC-01 owner, sales and support write, viewer reads but cannot write`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "Follow up")
    api.create(t.support.token, t.workspaceId, body()).andExpect(status().isCreated)
    api.create(t.viewer.token, t.workspaceId, body()).andExpect(status().isForbidden)
    api.update(t.viewer.token, t.workspaceId, id, body()).andExpect(status().isForbidden)
    api.complete(t.viewer.token, t.workspaceId, id).andExpect(status().isForbidden)
    api.archive(t.viewer.token, t.workspaceId, id).andExpect(status().isForbidden)
    api
      .get(t.viewer.token, t.workspaceId, id)
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.title").value("Follow up"))
    api.list(t.viewer.token, t.workspaceId).andExpect(status().isOk).andExpect(jsonPath("$.total").value(2))
    api.list(null, t.workspaceId).andExpect(status().isUnauthorized)
  }

  @Test
  fun `TC-02 TC-03 validation`() {
    val t = team()
    val token = t.owner.token
    api.create(token, t.workspaceId, mapOf("title" to "x")).andExpect(status().isBadRequest)
    api.create(token, t.workspaceId, body("title" to "  ")).andExpect(status().isBadRequest)
    api.create(token, t.workspaceId, body("title" to "x".repeat(201))).andExpect(status().isBadRequest)
    api.create(token, t.workspaceId, body("notes" to "x".repeat(5001))).andExpect(status().isBadRequest)
    api
      .create(token, t.workspaceId, body("type" to "NOTE", "dueAt" to Instant.now().toString()))
      .andExpect(status().isBadRequest)
    api
      .create(token, t.workspaceId, body("title" to "  Trimmed  ", "notes" to "  "))
      .andExpect(status().isCreated)
      .andExpect(jsonPath("$.title").value("Trimmed"))
      .andExpect(jsonPath("$.notes").doesNotExist())
      .andExpect(jsonPath("$.completed").value(false))
  }

  @Test
  fun `TC-04 TC-05 links must exist, the contact must belong to the customer, the assignee must be a member`() {
    val t = team()
    val token = t.owner.token
    val customer = customers.createId(token, t.workspaceId, "Larsson")
    val other = customers.createId(token, t.workspaceId, "Other")
    val contact = contacts.createId(token, t.workspaceId, customer, "Anna")
    val lead = leads.createId(token, t.workspaceId, "Lena")
    api
      .create(
        token,
        t.workspaceId,
        body("customerId" to customer.toString(), "contactId" to contact.toString(), "leadId" to lead.toString()),
      ).andExpect(status().isCreated)
      .andExpect(jsonPath("$.relatedName").value("Anna"))
    api
      .create(token, t.workspaceId, body("customerId" to other.toString(), "contactId" to contact.toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("contact_not_found"))
    api
      .create(token, t.workspaceId, body("leadId" to UUID.randomUUID().toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("lead_not_found"))
    api
      .create(token, t.workspaceId, body("dealId" to UUID.randomUUID().toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("deal_not_found"))
    api
      .create(token, t.workspaceId, body("assigneeId" to workspaces.newUser().id.toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("assignee_not_found"))
    api
      .create(token, t.workspaceId, body("assigneeId" to t.sales.id.toString()))
      .andExpect(status().isCreated)
      .andExpect(jsonPath("$.assigneeEmail").value(t.sales.email))
  }

  @Test
  fun `TC-06 TC-07 complete and reopen, repeating changes nothing, notes cannot be completed`() {
    val t = team()
    val token = t.owner.token
    val id = api.createId(token, t.workspaceId, "Task")
    val first =
      api
        .complete(token, t.workspaceId, id)
        .andExpect(jsonPath("$.completed").value(true))
        .andReturn()
        .response.contentAsString
    val stamp = api.json.readTree(first)["completedAt"].asString()
    api.complete(token, t.workspaceId, id).andExpect(jsonPath("$.completedAt").value(stamp))
    api.reopen(token, t.workspaceId, id).andExpect(jsonPath("$.completed").value(false))
    api.reopen(token, t.workspaceId, id).andExpect(status().isOk)
    val note =
      api
        .create(token, t.workspaceId, body("type" to "NOTE"))
        .andReturn()
        .response.contentAsString
    val noteId = api.json.readTree(note)["id"].asString()
    api.complete(token, t.workspaceId, noteId).andExpect(status().isBadRequest)
    api.update(token, t.workspaceId, id, body("title" to "Renamed")).andExpect(jsonPath("$.completed").value(false))
  }

  @Test
  fun `TC-08 TC-09 overdue flag, list order, status and type filters, counts`() {
    val t = team()
    val token = t.owner.token
    val past = Instant.now().minus(2, ChronoUnit.DAYS).toString()
    val soon = Instant.now().plus(1, ChronoUnit.DAYS).toString()
    api.createId(token, t.workspaceId, "Later", "dueAt" to soon)
    api.createId(token, t.workspaceId, "Undated")
    api.createId(token, t.workspaceId, "Late", "dueAt" to past)
    val done = api.createId(token, t.workspaceId, "Done")
    api.complete(token, t.workspaceId, done).andExpect(status().isOk)
    api.create(token, t.workspaceId, body("type" to "CALL", "title" to "Ring")).andExpect(status().isCreated)

    api
      .list(token, t.workspaceId, "?type=TASK&status=OPEN")
      .andExpect(jsonPath("$.total").value(3))
      .andExpect(jsonPath("$.items[0].title").value("Late"))
      .andExpect(jsonPath("$.items[0].overdue").value(true))
      .andExpect(jsonPath("$.items[1].title").value("Later"))
      .andExpect(jsonPath("$.items[2].title").value("Undated"))
      .andExpect(jsonPath("$.counts.task").value(3))
      .andExpect(jsonPath("$.counts.call").value(1))
      .andExpect(jsonPath("$.counts.all").value(4))
    api
      .list(token, t.workspaceId, "?status=COMPLETED")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].title").value("Done"))
      .andExpect(jsonPath("$.items[0].overdue").value(false))
    api.list(token, t.workspaceId, "?search=LAT").andExpect(jsonPath("$.total").value(2))
    api.list(token, t.workspaceId, "?search=%25").andExpect(jsonPath("$.total").value(0))
  }

  @Test
  fun `TC-10 assignee filters and invalid query values`() {
    val t = team()
    val token = t.owner.token
    api.createId(token, t.workspaceId, "Mine", "assigneeId" to t.sales.id.toString())
    api.createId(token, t.workspaceId, "Nobody")
    api.list(token, t.workspaceId, "?assigneeId=${t.sales.id}").andExpect(jsonPath("$.total").value(1))
    api.list(token, t.workspaceId, "?unassigned=true").andExpect(jsonPath("$.total").value(1))
    api.list(token, t.workspaceId, "?unassigned=true&assigneeId=${t.sales.id}").andExpect(status().isBadRequest)
    api.list(token, t.workspaceId, "?type=BOGUS").andExpect(status().isBadRequest)
    api.list(token, t.workspaceId, "?size=0").andExpect(status().isBadRequest)
    api.list(token, t.workspaceId, "?size=101").andExpect(status().isBadRequest)
    api.list(token, t.workspaceId, "?page=-1").andExpect(status().isBadRequest)
    api.list(token, t.workspaceId, "?search=${"x".repeat(101)}").andExpect(status().isBadRequest)
    api.list(token, t.workspaceId, "?size=1&page=1").andExpect(jsonPath("$.items.length()").value(1))
  }

  @Test
  fun `TC-11 TC-12 update replaces fields and clears links, a completed activity cannot become a note`() {
    val t = team()
    val token = t.owner.token
    val customer = customers.createId(token, t.workspaceId, "Larsson")
    val id = api.createId(token, t.workspaceId, "Task", "customerId" to customer.toString())
    api
      .update(token, t.workspaceId, id, body("title" to "Edited", "type" to "MEETING"))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.type").value("MEETING"))
      .andExpect(jsonPath("$.customerId").doesNotExist())
    api.complete(token, t.workspaceId, id).andExpect(status().isOk)
    api.update(token, t.workspaceId, id, body("type" to "NOTE")).andExpect(status().isBadRequest)
    api.update(token, t.workspaceId, UUID.randomUUID(), body()).andExpect(status().isNotFound)
  }

  @Test
  fun `TC-13 TC-14 archive hides the activity from reads and counts, repeating is fine`() {
    val t = team()
    val token = t.owner.token
    val id = api.createId(token, t.workspaceId, "Gone")
    api.archive(token, t.workspaceId, id).andExpect(status().isNoContent)
    api.archive(token, t.workspaceId, id).andExpect(status().isNoContent)
    api.get(token, t.workspaceId, id).andExpect(status().isNotFound)
    api.update(token, t.workspaceId, id, body()).andExpect(status().isNotFound)
    api.complete(token, t.workspaceId, id).andExpect(status().isNotFound)
    api.list(token, t.workspaceId).andExpect(jsonPath("$.total").value(0)).andExpect(jsonPath("$.counts.all").value(0))
    api.archive(token, t.workspaceId, UUID.randomUUID()).andExpect(status().isNotFound)
  }
}
