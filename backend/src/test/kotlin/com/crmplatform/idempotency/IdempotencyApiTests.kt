package com.crmplatform.idempotency

import com.crmplatform.IntegrationTest
import com.crmplatform.activity.ActivityClient
import com.crmplatform.audit.AuditClient
import com.crmplatform.audit.pairs
import com.crmplatform.customer.CustomerClient
import com.crmplatform.customer.domain.CustomerFields
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.order.OrderClient
import com.crmplatform.support.TicketClient
import com.crmplatform.workspace.ApiKeyClient
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.BeforeEach
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertNotEquals
import kotlin.test.assertNull

@IntegrationTest
@AutoConfigureMockMvc
class IdempotencyApiTests(
  @Autowired mvc: MockMvc,
  @Autowired private val store: CustomerStore,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val orders = OrderClient(mvc)
  private val activities = ActivityClient(mvc)
  private val tickets = TicketClient(mvc)
  private val audit = AuditClient(mvc)
  private val apiKeys = ApiKeyClient(mvc)
  private val api = KeyedClient(mvc)

  private lateinit var token: String
  private lateinit var ws: UUID
  private lateinit var customer: UUID
  private lateinit var ticket: UUID

  @BeforeEach
  fun setUp() {
    token = workspaces.newUser().token
    ws = workspaces.createId(token, "Studio")
    customer = customers.createId(token, ws, "Initech")
    ticket = tickets.createId(token, ws, "Late", customer)
  }

  private fun newKey() = UUID.randomUUID().toString()

  private fun order(price: Any = "10.00") =
    mapOf("customerId" to customer.toString(), "items" to listOf(OrderClient.item(unitPrice = price)))

  /** Path and body of each of the five creates. */
  private fun creates(): Map<String, Map<String, Any?>> =
    mapOf(
      "customers" to mapOf("name" to "Lan"),
      "orders" to order(),
      "activities" to mapOf("type" to "TASK", "title" to "Call", "dueAt" to "2026-12-30T03:00:00Z"),
      "tickets" to mapOf("subject" to "Broken frame", "customerId" to customer.toString()),
      "tickets/$ticket/messages" to mapOf("body" to "Hello"),
    )

  private fun count(path: String): Int {
    val result: ResultActions =
      when (path) {
        "customers" -> customers.list(token, ws)
        "orders" -> orders.list(token, ws)
        "activities" -> activities.list(token, ws)
        "tickets" -> tickets.list(token, ws)
        else -> tickets.messages(token, ws, ticket)
      }
    val body = api.read(result.andReturn().response)
    return if (body.isArray) body.size() else body["total"].asInt()
  }

  @Test
  fun `TC-01 the same key and body create one record on every endpoint`() {
    creates().forEach { (path, body) ->
      val key = newKey()
      val before = count(path)
      val first = api.post(token, ws, path, body, key)
      val second = api.post(token, ws, path, body, key)

      assertEquals(listOf(201, 201), listOf(first.status, second.status), path)
      assertNull(first.replayed(), path)
      assertEquals("true", second.replayed(), path)
      assertEquals(api.read(first), api.read(second), path)
      assertEquals(before + 1, count(path), path)
    }
  }

  @Test
  fun `TC-01 another API key of the workspace replays the same record`() {
    creates().forEach { (path, body) ->
      val key = newKey()
      val first = api.post(apiKeys.issue(token, ws).secret, ws, path, body, key, "X-Api-Key")
      val second = api.post(apiKeys.issue(token, ws).secret, ws, path, body, key, "X-Api-Key")

      assertEquals(listOf(201, 201), listOf(first.status, second.status), path)
      assertEquals("true", second.replayed(), path)
      assertEquals(api.id(first), api.id(second), path)
    }
  }

  @Test
  fun `TC-01 a price written differently is the same request`() {
    val key = newKey()
    val first = api.post(token, ws, "orders", order("10.00"), key)
    val second = api.post(token, ws, "orders", order(10), key)

    assertEquals("true", second.replayed())
    assertEquals(api.id(first), api.id(second))
  }

  @Test
  fun `TC-03 a key used for other data is refused and creates nothing`() {
    val key = newKey()
    api.post(token, ws, "orders", order(), key)
    val other = api.post(token, ws, "orders", order("11.00"), key)

    assertEquals(422, other.status)
    assertEquals("idempotency_key_reused", api.error(other))
    assertEquals(1, count("orders"))
  }

  @Test
  fun `TC-03 a key used on one endpoint is refused on every other`() {
    val all = creates()
    all.forEach { (path, body) ->
      val key = newKey()
      assertEquals(201, api.post(token, ws, path, body, key).status, path)
      val before = all.keys.associateWith(::count)
      all.filterKeys { it != path }.forEach { (otherPath, otherBody) ->
        val other = api.post(token, ws, otherPath, otherBody, key)
        assertEquals(422, other.status, "$path then $otherPath")
        assertEquals("idempotency_key_reused", api.error(other))
      }
      assertEquals(before, all.keys.associateWith(::count))
    }
  }

  @Test
  fun `TC-03 the same message for another ticket is another request`() {
    val key = newKey()
    val otherTicket = tickets.createId(token, ws, "Other", customer)
    api.post(token, ws, "tickets/$ticket/messages", mapOf("body" to "Hi"), key)
    val other = api.post(token, ws, "tickets/$otherTicket/messages", mapOf("body" to "Hi"), key)

    assertEquals(422, other.status)
  }

  @Test
  fun `TC-04 a failed create leaves the key free`() {
    val key = newKey()
    assertEquals(400, api.post(token, ws, "customers", mapOf("name" to " "), key).status)
    val fixed = api.post(token, ws, "customers", mapOf("name" to "Lan"), key)

    assertEquals(201, fixed.status)
    assertNull(fixed.replayed())
  }

  @Test
  fun `TC-05 without the header two requests create two records`() {
    creates().forEach { (path, body) ->
      val first = api.post(token, ws, path, body, null)
      val second = api.post(token, ws, path, body, null)

      assertEquals(listOf(201, 201), listOf(first.status, second.status), path)
      assertNull(second.replayed(), path)
      assertNotEquals(api.id(first), api.id(second), path)
    }
  }

  @Test
  fun `TC-07 workspaces do not share keys`() {
    val other = workspaces.newUser().token
    val otherWs = workspaces.createId(other, "Other studio")
    val key = newKey()
    val body = mapOf("name" to "Lan")
    val mine = api.post(token, ws, "customers", body, key)
    val theirs = api.post(other, otherWs, "customers", body, key)

    assertEquals(201, theirs.status)
    assertNull(theirs.replayed())
    assertNotEquals(api.id(mine), api.id(theirs))
    assertEquals(otherWs.toString(), api.read(theirs)["workspaceId"].asString())
  }

  @Test
  fun `TC-08 an outsider learns nothing from a real key`() {
    val outsider = workspaces.newUser().token
    creates().forEach { (path, body) ->
      val key = newKey()
      api.post(token, ws, path, body, key)
      val real = api.post(outsider, ws, path, body, key)
      val unknown = api.post(outsider, ws, path, body, newKey())
      val malformed = api.post(outsider, ws, path, body, "x".repeat(101))

      assertEquals(listOf(404, 404, 404), listOf(real, unknown, malformed).map { it.status }, path)
      assertEquals(unknown.contentAsString, real.contentAsString, path)
      assertNull(real.replayed(), path)
    }
  }

  @Test
  fun `a role that may not create may not replay either`() {
    val viewer = apiKeys.issue(token, ws, "VIEWER").secret
    val support = apiKeys.issue(token, ws, "SUPPORT").secret
    creates().forEach { (path, body) ->
      val key = newKey()
      api.post(token, ws, path, body, key)

      assertEquals(403, api.post(viewer, ws, path, body, key, "X-Api-Key").status, path)
      val expected = if (path == "orders") 403 else 201
      assertEquals(expected, api.post(support, ws, path, body, key, "X-Api-Key").status, path)
    }
  }

  @Test
  fun `TC-09 a replay at the customer limit returns the customer`() {
    repeat(98) { store.insert(ws, CustomerFields("Seed $it", null, null, null, null)) }
    val key = newKey()
    val body = mapOf("name" to "Number 100")
    val last = api.post(token, ws, "customers", body, key)
    assertEquals(201, last.status)
    assertEquals(100, store.countActive(ws))
    assertEquals(409, api.post(token, ws, "customers", body, newKey()).status)

    val replay = api.post(token, ws, "customers", body, key)
    assertEquals(201, replay.status)
    assertEquals(api.id(last), api.id(replay))
  }

  @Test
  fun `TC-10 a replay adds no audit entry`() {
    creates().forEach { (path, body) ->
      val key = newKey()
      api.post(token, ws, path, body, key)
      val before = audit.items(token, ws, "?size=100").pairs()
      assertEquals("true", api.post(token, ws, path, body, key).replayed(), path)
      assertEquals(before, audit.items(token, ws, "?size=100").pairs(), path)
    }
    val key = newKey()
    val body = mapOf("name" to "Audited")
    repeat(3) { api.post(token, ws, "customers", body, key) }
    // Initech from the setup, Lan from the loop, and one for the three requests above.
    assertEquals(3, audit.items(token, ws, "?size=100").pairs().count { it == "CUSTOMER:CREATED" })
  }

  @Test
  fun `a replay returns the record as it is now`() {
    val key = newKey()
    val created = api.post(token, ws, "orders", order(), key)
    orders.status(token, ws, api.id(created), "PAID")

    assertEquals("PAID", api.read(api.post(token, ws, "orders", order(), key))["status"].asString())
  }

  @Test
  fun `replays of archived records answer like the read endpoint`() {
    val archive =
      mapOf<String, (UUID) -> Unit>(
        "customers" to { customers.archive(token, ws, it) },
        "orders" to { orders.archive(token, ws, it) },
        "activities" to { activities.archive(token, ws, it) },
        "tickets" to { tickets.archive(token, ws, it) },
        "tickets/$ticket/messages" to { tickets.archive(token, ws, ticket) },
      )
    creates().forEach { (path, body) ->
      val key = newKey()
      archive.getValue(path)(api.id(api.post(token, ws, path, body, key)))
      val replay = api.post(token, ws, path, body, key)

      assertEquals(if (path == "customers") 201 else 404, replay.status, path)
      if (path == "customers") assertEquals("ARCHIVED", api.read(replay)["status"].asString())
    }
  }

  @Test
  fun `a key is 1 to 100 printable ASCII characters`() {
    val body = mapOf("name" to "Lan")
    listOf("", "x".repeat(101), "kh\u00f3a", "a\tb").forEach { key ->
      val response = api.post(token, ws, "customers", body, key)
      assertEquals(400, response.status, "key '$key'")
      assertEquals("validation_failed", api.error(response))
    }
    listOf("x", "~".repeat(100)).forEach { key ->
      assertEquals(201, api.post(token, ws, "customers", body, key).status)
    }
  }
}
