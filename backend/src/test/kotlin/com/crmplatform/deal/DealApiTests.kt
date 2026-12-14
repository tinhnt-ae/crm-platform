package com.crmplatform.deal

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
import java.time.LocalDate
import java.time.ZoneOffset
import java.util.UUID
import kotlin.test.assertEquals

/** Deal API: roles, validation, references, stages and history, board, list, archive (TC-01..TC-25). */
@IntegrationTest
@AutoConfigureMockMvc
class DealApiTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val contacts = ContactClient(mvc)
  private val leads = LeadClient(mvc)
  private val api = DealClient(mvc)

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
    return Team(
      id,
      owner,
      others[0],
      others[1],
      others[2],
      others[3],
      customers.createId(owner.token, id, "Larsson Home"),
    )
  }

  private fun today(): LocalDate = LocalDate.now(ZoneOffset.UTC)

  private fun idOf(json: String) = api.json.readTree(json)["id"].asString()

  @Test
  fun `TC-01 a sales member creates a deal in PROSPECTING and everyone reads it`() {
    val t = team()
    val contact = contacts.createId(t.owner.token, t.workspaceId, t.customerId, "Emma Larsson")
    val created =
      api
        .create(
          t.sales.token,
          t.workspaceId,
          mapOf(
            "title" to "  Pilot  ",
            "customerId" to t.customerId.toString(),
            "contactId" to contact.toString(),
            "ownerId" to t.sales.id.toString(),
            "amount" to 4200,
            "expectedCloseDate" to today().plusDays(30).toString(),
            "stage" to "WON",
          ),
        ).andExpect(status().isCreated)
        .andExpect(jsonPath("$.title").value("Pilot"))
        .andExpect(jsonPath("$.stage").value("PROSPECTING"))
        .andExpect(jsonPath("$.amount").value(4200.0))
        .andExpect(jsonPath("$.customerName").value("Larsson Home"))
        .andExpect(jsonPath("$.contactName").value("Emma Larsson"))
        .andExpect(jsonPath("$.ownerEmail").value(t.sales.email))
        .andExpect(jsonPath("$.closingSoon").value(false))
        .andReturn()
        .response.contentAsString
    val id = idOf(created)
    api.get(t.viewer.token, t.workspaceId, id).andExpect(status().isOk)
    api.history(t.viewer.token, t.workspaceId, id).andExpect(jsonPath("$.length()").value(0))
    for (user in listOf(t.owner, t.admin, t.support)) {
      api.createId(user.token, t.workspaceId, "By role", t.customerId)
    }
    api
      .board(t.viewer.token, t.workspaceId)
      .andExpect(jsonPath("$.columns[0].stage").value("PROSPECTING"))
      .andExpect(jsonPath("$.columns[0].count").value(4))
  }

  @Test
  fun `TC-02 moving a deal to WON records history and moves the board totals`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "Setup", t.customerId, "amount" to 9800)
    api.stage(t.sales.token, t.workspaceId, id, "PROPOSAL").andExpect(status().isOk)
    api
      .stage(t.sales.token, t.workspaceId, id, "WON")
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.stage").value("WON"))
      .andExpect(jsonPath("$.wonAt").exists())
      .andExpect(jsonPath("$.lostAt").doesNotExist())
    api
      .history(t.viewer.token, t.workspaceId, id)
      .andExpect(jsonPath("$.length()").value(2))
      .andExpect(jsonPath("$[0].fromStage").value("PROSPECTING"))
      .andExpect(jsonPath("$[0].toStage").value("PROPOSAL"))
      .andExpect(jsonPath("$[1].fromStage").value("PROPOSAL"))
      .andExpect(jsonPath("$[1].toStage").value("WON"))
      .andExpect(jsonPath("$[1].changedBy").value(t.sales.id.toString()))
    api
      .board(t.viewer.token, t.workspaceId)
      .andExpect(jsonPath("$.openCount").value(0))
      .andExpect(jsonPath("$.openAmount").value(0))
      .andExpect(jsonPath("$.wonThisMonthAmount").value(9800.0))
      .andExpect(jsonPath("$.columns[4].stage").value("WON"))
      .andExpect(jsonPath("$.columns[4].count").value(1))
      .andExpect(jsonPath("$.columns[4].total").value(9800.0))
      .andExpect(jsonPath("$.columns[4].deals[0].title").value("Setup"))
  }

  @Test
  fun `TC-03 the board owner filter narrows the columns but not the workspace totals`() {
    val t = team()
    api.createId(
      t.sales.token,
      t.workspaceId,
      "Mine",
      t.customerId,
      "amount" to 100,
      "ownerId" to t.sales.id.toString(),
    )
    api.createId(
      t.sales.token,
      t.workspaceId,
      "Theirs",
      t.customerId,
      "amount" to 250,
      "ownerId" to t.admin.id.toString(),
    )
    api.createId(t.sales.token, t.workspaceId, "Nobody", t.customerId, "amount" to 50)
    api
      .board(t.viewer.token, t.workspaceId, "?ownerId=${t.sales.id}")
      .andExpect(jsonPath("$.columns[0].count").value(1))
      .andExpect(jsonPath("$.columns[0].total").value(100.0))
      .andExpect(jsonPath("$.columns[0].deals[0].title").value("Mine"))
      .andExpect(jsonPath("$.openCount").value(3))
      .andExpect(jsonPath("$.openAmount").value(400.0))
    api
      .board(t.viewer.token, t.workspaceId, "?unassigned=true")
      .andExpect(jsonPath("$.columns[0].deals[0].title").value("Nobody"))
    api.board(t.viewer.token, t.workspaceId, "?unassigned=true&ownerId=${t.sales.id}").andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-05 a viewer cannot create, update, move or archive`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "Keep", t.customerId)
    val body = mapOf<String, Any?>("title" to "X", "customerId" to t.customerId.toString())
    api.create(t.viewer.token, t.workspaceId, body).andExpect(status().isForbidden)
    api.update(t.viewer.token, t.workspaceId, id, body).andExpect(status().isForbidden)
    api.stage(t.viewer.token, t.workspaceId, id, "WON").andExpect(status().isForbidden)
    api.archive(t.viewer.token, t.workspaceId, id).andExpect(status().isForbidden)
    api.get(t.viewer.token, t.workspaceId, id).andExpect(jsonPath("$.stage").value("PROSPECTING"))
    api.list(null, t.workspaceId).andExpect(status().isUnauthorized)
  }

  @Test
  fun `TC-07 invalid fields give 400 and TC-19 amount boundaries hold`() {
    val t = team()

    fun create(vararg extra: Pair<String, Any?>) =
      api.create(t.sales.token, t.workspaceId, mapOf<String, Any?>("customerId" to t.customerId.toString()) + extra)

    create("title" to " ").andExpect(status().isBadRequest)
    create().andExpect(status().isBadRequest)
    create("title" to "x".repeat(201)).andExpect(status().isBadRequest)
    create("title" to "x".repeat(200)).andExpect(status().isCreated)
    create("title" to "A", "amount" to -1).andExpect(status().isBadRequest)
    create("title" to "A", "amount" to 10.123).andExpect(status().isBadRequest)
    create("title" to "A", "amount" to 1000000000).andExpect(status().isBadRequest)
    create("title" to "A", "amount" to 0).andExpect(status().isCreated)
    create("title" to "A", "amount" to 999999999.99).andExpect(status().isCreated)
    create("title" to "A", "amount" to 10.5).andExpect(jsonPath("$.amount").value(10.5))
    api
      .create(t.sales.token, t.workspaceId, mapOf("title" to "No customer"))
      .andExpect(status().isBadRequest)
    api
      .create(
        t.sales.token,
        t.workspaceId,
        mapOf(
          "title" to "A",
          "customerId" to t.customerId.toString(),
          "expectedCloseDate" to "not-a-date",
        ),
      ).andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?size=0").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?stage=NOPE").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?unassigned=true&ownerId=${t.sales.id}").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?search=${"x".repeat(101)}").andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-08 an unknown or missing stage is rejected and writes no history`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "D", t.customerId)
    api.stage(t.sales.token, t.workspaceId, id, "DONE").andExpect(status().isBadRequest)
    api.stage(t.sales.token, t.workspaceId, id, null).andExpect(status().isBadRequest)
    api.history(t.sales.token, t.workspaceId, id).andExpect(jsonPath("$.length()").value(0))
  }

  @Test
  fun `TC-09 TC-10 TC-11 TC-12 references must exist, belong together and be active`() {
    val t = team()
    val archivedCustomer = customers.createId(t.owner.token, t.workspaceId, "Gone")
    customers.archive(t.owner.token, t.workspaceId, archivedCustomer).andExpect(status().isNoContent)
    val otherCustomer = customers.createId(t.owner.token, t.workspaceId, "Other")
    val otherContact = contacts.createId(t.owner.token, t.workspaceId, otherCustomer, "Not theirs")
    val archivedContact = contacts.createId(t.owner.token, t.workspaceId, t.customerId, "Left")
    contacts.archive(t.owner.token, t.workspaceId, archivedContact).andExpect(status().isNoContent)
    val outsider = workspaces.newUser()
    val archivedLead = leads.createId(t.owner.token, t.workspaceId, "Old lead")
    leads.archive(t.owner.token, t.workspaceId, archivedLead).andExpect(status().isNoContent)

    fun create(vararg extra: Pair<String, Any?>) =
      api.create(
        t.sales.token,
        t.workspaceId,
        mapOf<String, Any?>("title" to "D", "customerId" to t.customerId.toString()) + extra,
      )

    api
      .create(t.sales.token, t.workspaceId, mapOf("title" to "D", "customerId" to archivedCustomer.toString()))
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("customer_archived"))
    api
      .create(t.sales.token, t.workspaceId, mapOf("title" to "D", "customerId" to UUID.randomUUID().toString()))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("customer_not_found"))
    create(
      "contactId" to otherContact.toString(),
    ).andExpect(status().isNotFound).andExpect(jsonPath("$.error").value("contact_not_found"))
    create("contactId" to archivedContact.toString()).andExpect(status().isNotFound)
    create(
      "ownerId" to outsider.id.toString(),
    ).andExpect(status().isNotFound).andExpect(jsonPath("$.error").value("owner_not_found"))
    create(
      "leadId" to archivedLead.toString(),
    ).andExpect(status().isNotFound).andExpect(jsonPath("$.error").value("lead_not_found"))
    val id = api.createId(t.sales.token, t.workspaceId, "D", t.customerId)
    val update = mapOf<String, Any?>("title" to "D", "customerId" to t.customerId.toString())
    api
      .update(
        t.sales.token,
        t.workspaceId,
        id,
        update + ("contactId" to otherContact.toString()),
      ).andExpect(status().isNotFound)
    api
      .update(
        t.sales.token,
        t.workspaceId,
        id,
        update + ("ownerId" to outsider.id.toString()),
      ).andExpect(status().isNotFound)
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(1))
  }

  @Test
  fun `TC-09 TC-12 an update may not re-point a deal to an archived customer or a bad lead`() {
    val t = team()
    val archived = customers.createId(t.owner.token, t.workspaceId, "Gone")
    customers.archive(t.owner.token, t.workspaceId, archived).andExpect(status().isNoContent)
    val goneLead = leads.createId(t.owner.token, t.workspaceId, "Old lead")
    leads.archive(t.owner.token, t.workspaceId, goneLead).andExpect(status().isNoContent)
    val foreignLead =
      workspaces.newUser().let { other ->
        leads.createId(other.token, workspaces.createId(other.token, "Elsewhere"), "Foreign")
      }
    val id = api.createId(t.sales.token, t.workspaceId, "Keep", t.customerId)
    val update = mapOf<String, Any?>("title" to "Keep", "customerId" to t.customerId.toString())

    api
      .update(t.sales.token, t.workspaceId, id, update + ("customerId" to archived.toString()))
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("customer_archived"))
    for (lead in listOf(goneLead, foreignLead)) {
      api
        .update(t.sales.token, t.workspaceId, id, update + ("leadId" to lead.toString()))
        .andExpect(status().isNotFound)
        .andExpect(jsonPath("$.error").value("lead_not_found"))
    }
    api
      .get(t.viewer.token, t.workspaceId, id)
      .andExpect(jsonPath("$.customerId").value(t.customerId.toString()))
      .andExpect(jsonPath("$.leadId").doesNotExist())
  }

  @Test
  fun `TC-25 a deal on a customer archived later stays readable and editable`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "Survivor", t.customerId, "amount" to 10)
    customers.archive(t.owner.token, t.workspaceId, t.customerId).andExpect(status().isNoContent)
    api.get(t.viewer.token, t.workspaceId, id).andExpect(jsonPath("$.customerName").value("Larsson Home"))
    api.stage(t.sales.token, t.workspaceId, id, "QUALIFIED").andExpect(status().isOk)
    api
      .update(t.sales.token, t.workspaceId, id, mapOf("title" to "Renamed", "customerId" to t.customerId.toString()))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.title").value("Renamed"))
      .andExpect(jsonPath("$.stage").value("QUALIFIED"))
  }

  @Test
  fun `TC-13 an archived deal is gone everywhere and archiving is idempotent`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "Bye", t.customerId, "amount" to 70)
    api.archive(t.sales.token, t.workspaceId, id).andExpect(status().isNoContent)
    api.archive(t.sales.token, t.workspaceId, id).andExpect(status().isNoContent)
    val body = mapOf<String, Any?>("title" to "X", "customerId" to t.customerId.toString())
    api.get(t.sales.token, t.workspaceId, id).andExpect(status().isNotFound)
    api.history(t.sales.token, t.workspaceId, id).andExpect(status().isNotFound)
    api.update(t.sales.token, t.workspaceId, id, body).andExpect(status().isNotFound)
    api.stage(t.sales.token, t.workspaceId, id, "WON").andExpect(status().isNotFound)
    api
      .list(
        t.sales.token,
        t.workspaceId,
      ).andExpect(jsonPath("$.total").value(0))
      .andExpect(jsonPath("$.counts.all").value(0))
    api
      .board(
        t.sales.token,
        t.workspaceId,
      ).andExpect(jsonPath("$.openAmount").value(0))
      .andExpect(jsonPath("$.openCount").value(0))
  }

  @Test
  fun `TC-18 closing soon covers today through seven days ahead for open deals only`() {
    val t = team()

    fun soon(days: Long): Boolean {
      val id =
        api.createId(
          t.sales.token,
          t.workspaceId,
          "d$days",
          t.customerId,
          "expectedCloseDate" to today().plusDays(days).toString(),
        )
      return api.json
        .readTree(
          api
            .get(t.sales.token, t.workspaceId, id)
            .andReturn()
            .response.contentAsString,
        )["closingSoon"]
        .asBoolean()
    }
    assertEquals(listOf(false, true, true, false), listOf(soon(-1), soon(0), soon(7), soon(8)))
    val wonId =
      api.createId(
        t.sales.token,
        t.workspaceId,
        "won",
        t.customerId,
        "expectedCloseDate" to today().toString(),
      )
    api.stage(t.sales.token, t.workspaceId, wonId, "WON").andExpect(jsonPath("$.closingSoon").value(false))
  }

  @Test
  fun `TC-20 same stage is a no-op and WON LOST and reopen set and clear their timestamps`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "Flip", t.customerId)
    api.stage(t.sales.token, t.workspaceId, id, "PROSPECTING").andExpect(status().isOk)
    api.history(t.sales.token, t.workspaceId, id).andExpect(jsonPath("$.length()").value(0))
    api.stage(t.sales.token, t.workspaceId, id, "LOST").andExpect(jsonPath("$.lostAt").exists())
    api
      .stage(t.sales.token, t.workspaceId, id, "WON")
      .andExpect(jsonPath("$.lostAt").doesNotExist())
      .andExpect(jsonPath("$.wonAt").exists())
    api
      .stage(t.sales.token, t.workspaceId, id, "PROSPECTING")
      .andExpect(jsonPath("$.wonAt").doesNotExist())
      .andExpect(jsonPath("$.lostAt").doesNotExist())
    api.history(t.sales.token, t.workspaceId, id).andExpect(jsonPath("$.length()").value(3))
    api.stage(t.sales.token, t.workspaceId, id, "LOST")
    api
      .list(t.viewer.token, t.workspaceId, "?stage=LOST")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.counts.lost").value(1))
      .andExpect(jsonPath("$.counts.prospecting").value(0))
    for (i in 0..4) {
      api.board(t.viewer.token, t.workspaceId).andExpect(jsonPath("\$.columns[$i].count").value(0))
    }
  }

  @Test
  fun `TC-21 a column reports its full count and total but returns at most 50 cards`() {
    val t = team()
    repeat(51) { api.createId(t.sales.token, t.workspaceId, "Deal %02d".format(it), t.customerId, "amount" to 2) }
    api
      .board(t.viewer.token, t.workspaceId)
      .andExpect(jsonPath("$.columns[0].count").value(51))
      .andExpect(jsonPath("$.columns[0].total").value(102.0))
      .andExpect(jsonPath("$.columns[0].deals.length()").value(50))
  }

  @Test
  fun `list filters by stage owner customer and title search and orders by close date`() {
    val t = team()
    val other = customers.createId(t.owner.token, t.workspaceId, "Other")
    api.createId(t.sales.token, t.workspaceId, "No date", t.customerId)
    api.createId(t.sales.token, t.workspaceId, "Late 100%", t.customerId, "expectedCloseDate" to "2030-02-01")
    val early =
      api.createId(
        t.sales.token,
        t.workspaceId,
        "Early",
        other,
        "expectedCloseDate" to "2030-01-01",
        "ownerId" to t.sales.id.toString(),
      )
    api.stage(t.sales.token, t.workspaceId, early, "NEGOTIATION")
    api
      .list(t.viewer.token, t.workspaceId)
      .andExpect(jsonPath("$.items[0].title").value("Early"))
      .andExpect(jsonPath("$.items[1].title").value("Late 100%"))
      .andExpect(jsonPath("$.items[2].title").value("No date"))
      .andExpect(jsonPath("$.counts.all").value(3))
    api
      .list(
        t.viewer.token,
        t.workspaceId,
        "?stage=NEGOTIATION",
      ).andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.counts.all").value(3))
    api.list(t.viewer.token, t.workspaceId, "?customerId=$other").andExpect(jsonPath("$.total").value(1))
    api.list(t.viewer.token, t.workspaceId, "?ownerId=${t.sales.id}").andExpect(jsonPath("$.total").value(1))
    api.list(t.viewer.token, t.workspaceId, "?unassigned=true").andExpect(jsonPath("$.total").value(2))
    api.list(t.viewer.token, t.workspaceId, "?search=LATE").andExpect(jsonPath("$.total").value(1))
    api
      .list(
        t.viewer.token,
        t.workspaceId,
        "?search=a&size=1&page=0",
      ).andExpect(jsonPath("$.items.length()").value(1))
  }
}
