package com.crmplatform.order

import com.crmplatform.IntegrationTest
import com.crmplatform.audit.AuditClient
import com.crmplatform.audit.pairs
import com.crmplatform.customer.CustomerClient
import com.crmplatform.deal.DealClient
import com.crmplatform.order.OrderClient.Companion.item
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
import kotlin.test.assertTrue

/** Order API: roles, totals, validation, deal link, status, editing, archive, list, summary and audit. */
@IntegrationTest
@AutoConfigureMockMvc
class OrderApiTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val deals = DealClient(mvc)
  private val audit = AuditClient(mvc)
  private val api = OrderClient(mvc)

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
  ) = mapOf<String, Any?>("customerId" to t.customerId.toString(), "items" to listOf(item())) + extra

  private fun wonDeal(t: Team): UUID {
    val deal = deals.createId(t.owner.token, t.workspaceId, "Big deal", t.customerId)
    deals.stage(t.owner.token, t.workspaceId, deal, "WON").andExpect(status().isOk)
    return deal
  }

  @Test
  fun `TC-01 TC-03 TC-12 an order gets server numbers and totals and ignores a client total or status`() {
    val t = team()
    api
      .create(
        t.sales.token,
        t.workspaceId,
        body(
          t,
          "notes" to "  Rush  ",
          "total" to "1.00",
          "status" to "PAID",
          "items" to listOf(item("Chair", 2, "10.00"), item("Lamp", 1, "5.5")),
        ),
      ).andExpect(status().isCreated)
      .andExpect(jsonPath("$.number").value(1001))
      .andExpect(jsonPath("$.status").value("DRAFT"))
      .andExpect(jsonPath("$.notes").value("Rush"))
      .andExpect(jsonPath("$.customerName").value("Larsson Home"))
      .andExpect(jsonPath("$.itemCount").value(2))
      .andExpect(jsonPath("$.items[0].lineTotal").value(20.0))
      .andExpect(jsonPath("$.items[1].lineTotal").value(5.5))
      .andExpect(jsonPath("$.total").value(25.5))
    api
      .create(t.owner.token, t.workspaceId, body(t))
      .andExpect(status().isCreated)
      .andExpect(jsonPath("$.number").value(1002))
  }

  @Test
  fun `TC-02 TC-13 everyone reads, only Owner, Admin and Sales write, and a non-member sees nothing`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId)
    val outsider = workspaces.newUser()
    for (reader in listOf(t.owner, t.admin, t.sales, t.support, t.viewer)) {
      api.list(reader.token, t.workspaceId).andExpect(status().isOk)
      api.get(reader.token, t.workspaceId, id).andExpect(status().isOk)
      api.summary(reader.token, t.workspaceId).andExpect(status().isOk)
    }
    for (writer in listOf(t.owner, t.admin, t.sales)) {
      api.create(writer.token, t.workspaceId, body(t)).andExpect(status().isCreated)
    }
    for (denied in listOf(t.support, t.viewer)) {
      api.create(denied.token, t.workspaceId, body(t)).andExpect(status().isForbidden)
      api.update(denied.token, t.workspaceId, id, body(t)).andExpect(status().isForbidden)
      api.status(denied.token, t.workspaceId, id, "PAID").andExpect(status().isForbidden)
      api.archive(denied.token, t.workspaceId, id).andExpect(status().isForbidden)
    }
    api.list(outsider.token, t.workspaceId).andExpect(status().isNotFound)
    api.create(outsider.token, t.workspaceId, body(t)).andExpect(status().isNotFound)
    api.get(null, t.workspaceId, id).andExpect(status().isUnauthorized)
    api.get(t.support.token, t.workspaceId, id).andExpect(jsonPath("$.status").value("DRAFT"))
  }

  @Test
  fun `TC-10 TC-11 quantity, price, item count and name limits are enforced at the boundaries`() {
    val t = team()

    fun create(items: List<Map<String, Any?>>) = api.create(t.owner.token, t.workspaceId, body(t, "items" to items))

    for (ok in listOf(1, 10_000)) create(listOf(item(quantity = ok))).andExpect(status().isCreated)
    for (bad in listOf(0, 10_001, -1)) {
      create(listOf(item(quantity = bad)))
        .andExpect(status().isBadRequest)
        .andExpect(jsonPath("$.error").value("validation_failed"))
    }
    for (ok in listOf("0.00", "0", "1500000", "1000000000.00", "12.30", "12.300")) {
      create(listOf(item(unitPrice = ok))).andExpect(status().isCreated)
    }
    for (bad in listOf("-0.01", "1000000000.01", "1.234")) {
      create(listOf(item(unitPrice = bad)))
        .andExpect(status().isBadRequest)
    }
    create(listOf(item(quantity = null))).andExpect(status().isBadRequest)
    create(listOf(item(unitPrice = null))).andExpect(status().isBadRequest)

    create(emptyList()).andExpect(status().isBadRequest)
    create(List(100) { item() }).andExpect(status().isCreated)
    // The largest order: 100 lines of 10,000 at the top price is 10^15, which the total column must hold.
    create(List(100) { item(quantity = 10_000, unitPrice = "1000000000.00") })
      .andExpect(status().isCreated)
      .andExpect(jsonPath("$.total").value(1.0e15))
    create(List(101) { item() }).andExpect(status().isBadRequest)
    api
      .create(t.owner.token, t.workspaceId, mapOf("customerId" to t.customerId.toString()))
      .andExpect(status().isBadRequest)

    create(listOf(item(name = "x".repeat(200)))).andExpect(status().isCreated)
    create(listOf(item(name = "x".repeat(201)))).andExpect(status().isBadRequest)
    create(listOf(item(name = "  "))).andExpect(status().isBadRequest)
    api.create(t.owner.token, t.workspaceId, body(t, "notes" to "n".repeat(2001))).andExpect(status().isBadRequest)
    api.create(t.owner.token, t.workspaceId, mapOf("items" to listOf(item()))).andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-02 TC-05 TC-06 TC-07 an order from a won deal takes its customer and a deal has one live order`() {
    val t = team()
    val deal = wonDeal(t)
    val created =
      api
        .create(t.sales.token, t.workspaceId, mapOf("dealId" to deal.toString(), "items" to listOf(item())))
        .andExpect(status().isCreated)
        .andExpect(jsonPath("$.customerId").value(t.customerId.toString()))
        .andExpect(jsonPath("$.dealId").value(deal.toString()))
        .andReturn()
        .response.contentAsString
    val first = UUID.fromString(api.json.readTree(created)["id"].asString())
    deals.stage(t.owner.token, t.workspaceId, deal, "WON").andExpect(status().isOk)

    api
      .create(t.owner.token, t.workspaceId, mapOf("dealId" to deal.toString(), "items" to listOf(item())))
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("order_exists_for_deal"))
    api.archive(t.owner.token, t.workspaceId, first).andExpect(status().isNoContent)
    api
      .create(t.owner.token, t.workspaceId, mapOf("dealId" to deal.toString(), "items" to listOf(item())))
      .andExpect(status().isCreated)
  }

  @Test
  fun `TC-05 TC-07 a deal that is not won, unknown, or of another customer is refused`() {
    val t = team()
    val open = deals.createId(t.owner.token, t.workspaceId, "Open", t.customerId)
    val other = customers.createId(t.owner.token, t.workspaceId, "Other")
    val won = wonDeal(t)

    api
      .create(t.owner.token, t.workspaceId, mapOf("dealId" to open.toString(), "items" to listOf(item())))
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("deal_not_won"))
    deals.stage(t.owner.token, t.workspaceId, open, "LOST").andExpect(status().isOk)
    api
      .create(t.owner.token, t.workspaceId, mapOf("dealId" to open.toString(), "items" to listOf(item())))
      .andExpect(status().isConflict)
    api
      .create(t.owner.token, t.workspaceId, mapOf("dealId" to UUID.randomUUID().toString(), "items" to listOf(item())))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("deal_not_found"))
    api
      .create(
        t.owner.token,
        t.workspaceId,
        mapOf("dealId" to won.toString(), "customerId" to other.toString(), "items" to listOf(item())),
      ).andExpect(status().isBadRequest)
    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(0))
  }

  @Test
  fun `TC-03 TC-06 TC-08 an order moves only along the allowed transitions`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId)

    api
      .status(t.owner.token, t.workspaceId, id, "FULFILLED")
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("order_invalid_transition"))
    api.status(t.owner.token, t.workspaceId, id, null).andExpect(status().isBadRequest)
    api
      .status(t.owner.token, t.workspaceId, id, "PAID")
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.status").value("PAID"))
      .andExpect(jsonPath("$.paidAt").isNotEmpty)
      .andExpect(jsonPath("$.fulfilledAt").doesNotExist())
    api.status(t.owner.token, t.workspaceId, id, "PAID").andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, id, "DRAFT").andExpect(status().isConflict)
    api
      .status(t.owner.token, t.workspaceId, id, "FULFILLED")
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.fulfilledAt").isNotEmpty)
    for (target in listOf("DRAFT", "PAID", "CANCELLED")) {
      api
        .status(t.owner.token, t.workspaceId, id, target)
        .andExpect(status().isConflict)
        .andExpect(jsonPath("$.error").value("order_invalid_transition"))
    }
    api.status(t.owner.token, t.workspaceId, id, "FULFILLED").andExpect(status().isOk)

    val cancelled = api.createId(t.owner.token, t.workspaceId, t.customerId)
    api.status(t.owner.token, t.workspaceId, cancelled, "CANCELLED").andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, cancelled, "PAID").andExpect(status().isConflict)
    val paid = api.createId(t.owner.token, t.workspaceId, t.customerId)
    api.status(t.owner.token, t.workspaceId, paid, "PAID").andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, paid, "CANCELLED").andExpect(status().isOk)
  }

  @Test
  fun `TC-09 a draft is replaced in full and a started order is not editable`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId)
    val lines = listOf(item("A", 3, "2.50"), item("B", 1, "1.00"))
    val edit = body(t, "notes" to "Changed", "status" to "PAID", "items" to lines)

    api
      .update(t.sales.token, t.workspaceId, id, edit)
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.status").value("DRAFT"))
      .andExpect(jsonPath("$.total").value(8.5))
      .andExpect(jsonPath("$.items.length()").value(2))
      .andExpect(jsonPath("$.items[0].productName").value("A"))
    api.update(t.sales.token, t.workspaceId, id, body(t, "items" to emptyList<Any>())).andExpect(status().isBadRequest)
    api.status(t.owner.token, t.workspaceId, id, "PAID").andExpect(status().isOk)
    api
      .update(t.owner.token, t.workspaceId, id, edit)
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("order_not_editable"))
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.total").value(8.5))
  }

  @Test
  fun `TC-17 an order of an archived customer stays editable, a new one is refused, a changed customer is checked`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId)
    val other = customers.createId(t.owner.token, t.workspaceId, "Other")
    customers.archive(t.owner.token, t.workspaceId, t.customerId).andExpect(status().isNoContent)

    api.update(t.owner.token, t.workspaceId, id, body(t, "notes" to "still fine")).andExpect(status().isOk)
    api
      .create(t.owner.token, t.workspaceId, body(t))
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("customer_archived"))
    api.update(t.owner.token, t.workspaceId, id, body(t, "customerId" to other.toString())).andExpect(status().isOk)
    api
      .update(t.owner.token, t.workspaceId, id, body(t, "customerId" to t.customerId.toString()))
      .andExpect(status().isConflict)
    api
      .update(t.owner.token, t.workspaceId, id, body(t, "customerId" to UUID.randomUUID().toString()))
      .andExpect(status().isNotFound)
  }

  @Test
  fun `TC-15 only a draft is archived, twice is fine, and an archived order is gone`() {
    val t = team()
    val draft = api.createId(t.owner.token, t.workspaceId, t.customerId)
    val paid = api.createId(t.owner.token, t.workspaceId, t.customerId)
    api.status(t.owner.token, t.workspaceId, paid, "PAID").andExpect(status().isOk)

    api
      .archive(t.owner.token, t.workspaceId, paid)
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("order_not_archivable"))
    api.archive(t.owner.token, t.workspaceId, draft).andExpect(status().isNoContent)
    api.archive(t.owner.token, t.workspaceId, draft).andExpect(status().isNoContent)
    api.archive(t.owner.token, t.workspaceId, UUID.randomUUID()).andExpect(status().isNotFound)
    api.get(t.owner.token, t.workspaceId, draft).andExpect(status().isNotFound)
    api.update(t.owner.token, t.workspaceId, draft, body(t)).andExpect(status().isNotFound)
    api.status(t.owner.token, t.workspaceId, draft, "PAID").andExpect(status().isNotFound)
    api
      .list(t.owner.token, t.workspaceId)
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.counts.all").value(1))
  }

  @Test
  fun `TC-04 the list is newest first, filtered, searched by number and counts ignore the status filter`() {
    val t = team()
    val other = customers.createId(t.owner.token, t.workspaceId, "Other")
    val a = api.createId(t.owner.token, t.workspaceId, t.customerId)
    val b = api.createId(t.owner.token, t.workspaceId, other)
    api.createId(t.owner.token, t.workspaceId, t.customerId)
    api.status(t.owner.token, t.workspaceId, a, "PAID").andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, b, "CANCELLED").andExpect(status().isOk)

    api
      .list(t.viewer.token, t.workspaceId)
      .andExpect(jsonPath("$.items[0].number").value(1003))
      .andExpect(jsonPath("$.items[2].number").value(1001))
      .andExpect(jsonPath("$.counts.draft").value(1))
      .andExpect(jsonPath("$.counts.paid").value(1))
      .andExpect(jsonPath("$.counts.cancelled").value(1))
      .andExpect(jsonPath("$.counts.fulfilled").value(0))
      .andExpect(jsonPath("$.counts.all").value(3))
    api
      .list(t.viewer.token, t.workspaceId, "?status=PAID&customerId=${t.customerId}")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].id").value(a.toString()))
      .andExpect(jsonPath("$.counts.all").value(2))
    api.list(t.viewer.token, t.workspaceId, "?search=1002").andExpect(jsonPath("$.total").value(1))
    api.list(t.viewer.token, t.workspaceId, "?search=100").andExpect(jsonPath("$.total").value(3))
    api.list(t.viewer.token, t.workspaceId, "?search=%25").andExpect(jsonPath("$.total").value(0))
    api.list(t.viewer.token, t.workspaceId, "?search=_").andExpect(jsonPath("$.total").value(0))
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.size").value(20))
    api.list(t.viewer.token, t.workspaceId, "?page=1&size=2").andExpect(jsonPath("$.items.length()").value(1))
    api.list(t.viewer.token, t.workspaceId, "?size=100").andExpect(status().isOk)
    api.list(t.viewer.token, t.workspaceId, "?size=101").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?size=0").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?page=-1").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?status=NOPE").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?search=" + "9".repeat(100)).andExpect(status().isOk)
    api.list(t.viewer.token, t.workspaceId, "?search=" + "9".repeat(101)).andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-04 the summary adds up drafts, this month's revenue and fulfilled orders`() {
    val t = team()
    api
      .create(
        t.owner.token,
        t.workspaceId,
        body(t, "items" to listOf(item(quantity = 2, unitPrice = "10.00"))),
      ).andExpect(status().isCreated)
    val paid = api.createId(t.owner.token, t.workspaceId, t.customerId)
    val done = api.createId(t.owner.token, t.workspaceId, t.customerId)
    val cancelled = api.createId(t.owner.token, t.workspaceId, t.customerId)
    api.status(t.owner.token, t.workspaceId, paid, "PAID").andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, done, "PAID").andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, done, "FULFILLED").andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, cancelled, "CANCELLED").andExpect(status().isOk)

    api
      .summary(t.viewer.token, t.workspaceId)
      .andExpect(jsonPath("$.awaitingPayment").value(20.0))
      .andExpect(jsonPath("$.revenueThisMonth").value(20.0))
      .andExpect(jsonPath("$.fulfilledThisMonth").value(1))
  }

  @Test
  fun `TC-03 create, update, status change and archive are audited and rejected requests are not`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId)
    api.update(t.owner.token, t.workspaceId, id, body(t)).andExpect(status().isOk)
    api
      .update(t.owner.token, t.workspaceId, id, body(t, "notes" to "n", "items" to listOf(item(quantity = 4))))
      .andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, id, "FULFILLED").andExpect(status().isConflict)
    api.status(t.owner.token, t.workspaceId, id, "PAID").andExpect(status().isOk)
    api.status(t.owner.token, t.workspaceId, id, "PAID").andExpect(status().isOk)
    api.archive(t.owner.token, t.workspaceId, id).andExpect(status().isConflict)
    val draft = api.createId(t.owner.token, t.workspaceId, t.customerId)
    api.archive(t.owner.token, t.workspaceId, draft).andExpect(status().isNoContent)
    api.archive(t.owner.token, t.workspaceId, draft).andExpect(status().isNoContent)

    val items = audit.items(t.owner.token, t.workspaceId, "?entityId=$id")

    assertEquals(listOf("ORDER:STATUS_CHANGED", "ORDER:UPDATED", "ORDER:CREATED"), items.pairs())
    assertEquals(listOf("notes", "items"), items[1]["changedFields"].values().map { it.asString() })
    val draftItems = audit.items(t.owner.token, t.workspaceId, "?entityId=$draft")
    assertEquals(listOf("ORDER:ARCHIVED", "ORDER:CREATED"), draftItems.pairs())
    assertEquals(
      listOf("ORDER:CREATED"),
      audit.items(t.owner.token, t.workspaceId, "?entityType=ORDER&entityId=$id&action=CREATED").pairs(),
    )
  }

  @Test
  fun `TC-18 a deal that changes or is archived after the order leaves the order alone`() {
    val t = team()
    val deal = wonDeal(t)
    val id =
      UUID.fromString(
        api.json
          .readTree(
            api
              .create(t.owner.token, t.workspaceId, mapOf("dealId" to deal.toString(), "items" to listOf(item())))
              .andReturn()
              .response.contentAsString,
          )["id"]
          .asString(),
      )
    deals.stage(t.owner.token, t.workspaceId, deal, "LOST").andExpect(status().isOk)
    deals.archive(t.owner.token, t.workspaceId, deal).andExpect(status().isNoContent)

    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.dealId").value(deal.toString()))
    api
      .update(t.owner.token, t.workspaceId, id, body(t, "dealId" to UUID.randomUUID().toString()))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.dealId").value(deal.toString()))
    val other = customers.createId(t.owner.token, t.workspaceId, "Other")
    api
      .update(t.owner.token, t.workspaceId, id, body(t, "customerId" to other.toString()))
      .andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-13 the role is checked before the input and the lookups, and a non-member sees nothing`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId)
    val broken = mapOf<String, Any?>("items" to emptyList<Any>())
    val outsider = workspaces.newUser()

    for (denied in listOf(t.support, t.viewer)) {
      api.create(denied.token, t.workspaceId, broken).andExpect(status().isForbidden)
      api.update(denied.token, t.workspaceId, id, broken).andExpect(status().isForbidden)
      api.update(denied.token, t.workspaceId, UUID.randomUUID(), body(t)).andExpect(status().isForbidden)
      api.status(denied.token, t.workspaceId, UUID.randomUUID(), "PAID").andExpect(status().isForbidden)
      api.status(denied.token, t.workspaceId, id, null).andExpect(status().isForbidden)
      api.archive(denied.token, t.workspaceId, UUID.randomUUID()).andExpect(status().isForbidden)
    }
    api.create(t.sales.token, t.workspaceId, broken).andExpect(status().isBadRequest)
    api.update(t.sales.token, t.workspaceId, UUID.randomUUID(), broken).andExpect(status().isBadRequest)
    api.update(outsider.token, t.workspaceId, id, broken).andExpect(status().isNotFound)
    api.status(outsider.token, t.workspaceId, id, "PAID").andExpect(status().isNotFound)
    api.archive(outsider.token, t.workspaceId, id).andExpect(status().isNotFound)
    api.get(outsider.token, t.workspaceId, id).andExpect(status().isNotFound)
  }

  @Test
  fun `TC-06 a cancelled order frees its deal, an active one does not, and the deal is left alone`() {
    val t = team()
    val deal = wonDeal(t)
    val dealBefore =
      deals
        .get(t.owner.token, t.workspaceId, deal)
        .andReturn()
        .response.contentAsString
    val fromDeal = mapOf<String, Any?>("dealId" to deal.toString(), "items" to listOf(item()))

    val first =
      UUID.fromString(
        api.json
          .readTree(
            api
              .create(t.owner.token, t.workspaceId, fromDeal)
              .andReturn()
              .response.contentAsString,
          )["id"]
          .asString(),
      )
    assertEquals(
      dealBefore,
      deals
        .get(t.owner.token, t.workspaceId, deal)
        .andReturn()
        .response.contentAsString,
    )
    api.status(t.owner.token, t.workspaceId, first, "PAID").andExpect(status().isOk)
    api.create(t.owner.token, t.workspaceId, fromDeal).andExpect(status().isConflict)
    api.status(t.owner.token, t.workspaceId, first, "CANCELLED").andExpect(status().isOk)

    api.create(t.owner.token, t.workspaceId, fromDeal).andExpect(status().isCreated)
    api.get(t.owner.token, t.workspaceId, first).andExpect(jsonPath("$.status").value("CANCELLED"))
    api.create(t.owner.token, t.workspaceId, fromDeal).andExpect(status().isConflict)
  }

  @Test
  fun `TC-01 totals keep exact two-decimal arithmetic`() {
    val t = team()
    val raw =
      api
        .create(t.owner.token, t.workspaceId, body(t, "items" to listOf(item(quantity = 3, unitPrice = "0.10"))))
        .andExpect(status().isCreated)
        .andReturn()
        .response.contentAsString

    assertTrue(raw.contains("\"lineTotal\":0.30"), raw)
    assertTrue(raw.contains("\"total\":0.30"), raw)
  }
}
