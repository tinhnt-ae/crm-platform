package com.crmplatform.contact

import com.crmplatform.IntegrationTest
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
import kotlin.test.assertNotEquals

/** Contact API: roles, validation, customer rules, paging and archiving (TC-01..TC-12, TC-14). */
@IntegrationTest
@AutoConfigureMockMvc
class ContactApiTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val customers = CustomerClient(mvc)
  private val api = ContactClient(mvc)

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
    val customer = customers.createId(owner.token, id, "Globex")
    return Team(id, owner, others[0], others[1], others[2], others[3], customer)
  }

  private fun body(
    t: Team,
    name: String = "Ann",
    vararg extra: Pair<String, String?>,
  ) = mapOf<String, String?>("customerId" to t.customerId.toString(), "name" to name) + extra

  private fun idOf(json: String) = api.json.readTree(json)["id"].asString()

  @Test
  fun `TC-01 a sales member creates a contact and everyone reads it`() {
    val t = team()
    val created =
      api
        .create(
          t.sales.token,
          t.workspaceId,
          body(t, "  Ann  ", "email" to "Ann@Globex.COM", "phone" to " ", "jobTitle" to "CTO"),
        ).andExpect(status().isCreated)
        .andExpect(jsonPath("$.name").value("Ann"))
        .andExpect(jsonPath("$.email").value("ann@globex.com"))
        .andExpect(jsonPath("$.phone").doesNotExist())
        .andExpect(jsonPath("$.jobTitle").value("CTO"))
        .andExpect(jsonPath("$.status").value("ACTIVE"))
        .andExpect(jsonPath("$.customerId").value(t.customerId.toString()))
        .andExpect(jsonPath("$.workspaceId").value(t.workspaceId.toString()))
        .andReturn()
        .response.contentAsString
    val id = idOf(created)
    api.get(t.viewer.token, t.workspaceId, id).andExpect(status().isOk).andExpect(jsonPath("$.name").value("Ann"))
  }

  @Test
  fun `TC-02 an update changes fields, re-assigns to another active customer and bumps updated_at`() {
    val t = team()
    val other = customers.createId(t.owner.token, t.workspaceId, "Initech")
    val created =
      api
        .create(t.owner.token, t.workspaceId, body(t))
        .andReturn()
        .response.contentAsString
    val id = idOf(created)
    val before = api.json.readTree(created)["updatedAt"].asString()
    val update = mapOf<String, String?>("customerId" to other.toString(), "name" to "Ann B", "phone" to "555-0100")
    listOf(t.owner, t.admin, t.sales, t.support).forEach {
      api.update(it.token, t.workspaceId, id, update).andExpect(status().isOk)
    }
    val after =
      api
        .get(t.owner.token, t.workspaceId, id)
        .andExpect(jsonPath("$.name").value("Ann B"))
        .andExpect(jsonPath("$.customerId").value(other.toString()))
        .andReturn()
        .response.contentAsString
    assertNotEquals(before, api.json.readTree(after)["updatedAt"].asString())
  }

  @Test
  fun `TC-03 members list contacts filtered by customer, paged and sorted by name`() {
    val t = team()
    val other = customers.createId(t.owner.token, t.workspaceId, "Initech")
    listOf("Carol", "Alice", "Bob").forEach { api.createId(t.owner.token, t.workspaceId, t.customerId, it) }
    api.createId(t.owner.token, t.workspaceId, other, "Zed")
    api
      .list(t.viewer.token, t.workspaceId, "?customerId=${t.customerId}&page=0&size=2")
      .andExpect(jsonPath("$.items.length()").value(2))
      .andExpect(jsonPath("$.items[0].name").value("Alice"))
      .andExpect(jsonPath("$.items[1].name").value("Bob"))
      .andExpect(jsonPath("$.total").value(3))
    api
      .list(t.viewer.token, t.workspaceId, "?customerId=${t.customerId}&page=1&size=2")
      .andExpect(jsonPath("$.items.length()").value(1))
      .andExpect(jsonPath("$.items[0].name").value("Carol"))
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(4))
  }

  @Test
  fun `TC-04 a viewer can read but not create, update or archive`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId, "Hooli")
    api.create(t.viewer.token, t.workspaceId, body(t)).andExpect(status().isForbidden)
    // authorization comes before validation: an invalid body is still 403 for a Viewer
    api.create(t.viewer.token, t.workspaceId, emptyMap()).andExpect(status().isForbidden)
    api.update(t.viewer.token, t.workspaceId, id, emptyMap()).andExpect(status().isForbidden)
    api.update(t.viewer.token, t.workspaceId, id, body(t, "X")).andExpect(status().isForbidden)
    api.archive(t.viewer.token, t.workspaceId, id).andExpect(status().isForbidden)
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.name").value("Hooli"))
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.status").value("ACTIVE"))
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(1))
  }

  @Test
  fun `unauthenticated callers get 401`() {
    val t = team()
    api.list(null, t.workspaceId).andExpect(status().isUnauthorized)
    api.create(null, t.workspaceId, body(t)).andExpect(status().isUnauthorized)
  }

  @Test
  fun `TC-06 invalid input is 400 with nothing stored, but a non-member gets 404 first`() {
    val t = team()
    val customer = t.customerId.toString()
    val bad =
      listOf(
        emptyMap(),
        mapOf("name" to "Ok"),
        mapOf("customerId" to customer, "name" to "   "),
        mapOf("customerId" to customer, "name" to "x".repeat(201)),
        mapOf("customerId" to customer, "name" to "Ok", "email" to "not-an-email"),
        mapOf("customerId" to customer, "name" to "Ok", "phone" to "1".repeat(51)),
        mapOf("customerId" to customer, "name" to "Ok", "jobTitle" to "j".repeat(201)),
      )
    bad.forEach { api.create(t.owner.token, t.workspaceId, it).andExpect(status().isBadRequest) }
    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(0))

    val id = api.createId(t.owner.token, t.workspaceId, t.customerId, "Keep")
    api.update(t.owner.token, t.workspaceId, id, body(t, "")).andExpect(status().isBadRequest)
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.name").value("Keep"))

    val outsider = workspaces.newUser()
    api.create(outsider.token, t.workspaceId, emptyMap()).andExpect(status().isNotFound)
  }

  @Test
  fun `TC-07 a customer from another workspace or an unknown customer is 404 and writes nothing`() {
    val t = team()
    val stranger = workspaces.newUser()
    val strangerWs = workspaces.createId(stranger.token, "Other")
    val foreign = customers.createId(stranger.token, strangerWs, "Foreign")
    listOf(foreign, UUID.randomUUID()).forEach {
      api
        .create(t.owner.token, t.workspaceId, mapOf("customerId" to it.toString(), "name" to "Ann"))
        .andExpect(status().isNotFound)
    }
    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(0))

    val id = api.createId(t.owner.token, t.workspaceId, t.customerId, "Ann")
    api
      .update(t.owner.token, t.workspaceId, id, mapOf("customerId" to foreign.toString(), "name" to "Ann"))
      .andExpect(status().isNotFound)
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.customerId").value(t.customerId.toString()))
  }

  @Test
  fun `TC-08 creating or re-assigning to an archived customer is 409`() {
    val t = team()
    val dead = customers.createId(t.owner.token, t.workspaceId, "Dead")
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId, "Ann")
    customers.archive(t.owner.token, t.workspaceId, dead).andExpect(status().isNoContent)
    api
      .create(t.owner.token, t.workspaceId, mapOf("customerId" to dead.toString(), "name" to "New"))
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("customer_archived"))
    api
      .update(t.owner.token, t.workspaceId, id, mapOf("customerId" to dead.toString(), "name" to "Ann"))
      .andExpect(status().isConflict)
    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(1))
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.customerId").value(t.customerId.toString()))
  }

  @Test
  fun `TC-09 field limits are accepted exactly and rejected one over`() {
    val t = team()
    val customer = t.customerId.toString()
    val exact =
      mapOf(
        "customerId" to customer,
        "name" to "n".repeat(200),
        "email" to "a".repeat(246) + "@b.co.uk",
        "phone" to "1".repeat(50),
      )
    assertEquals(254, exact.getValue("email").length)
    api.create(t.owner.token, t.workspaceId, exact).andExpect(status().isCreated)
    api.create(t.owner.token, t.workspaceId, exact + ("name" to "n".repeat(201))).andExpect(status().isBadRequest)
    val longEmail = "email" to "a".repeat(247) + "@b.co.uk"
    api.create(t.owner.token, t.workspaceId, exact + longEmail).andExpect(status().isBadRequest)
    api.create(t.owner.token, t.workspaceId, exact + ("phone" to "1".repeat(51))).andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-10 list paging and status parameters are validated, an out-of-range page is empty`() {
    val t = team()
    api.createId(t.owner.token, t.workspaceId, t.customerId, "Ann")
    api
      .list(t.owner.token, t.workspaceId, "?page=5&size=2")
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.items.length()").value(0))
      .andExpect(jsonPath("$.total").value(1))
    api.list(t.owner.token, t.workspaceId, "?size=100").andExpect(status().isOk)
    api.list(t.owner.token, t.workspaceId, "?size=101").andExpect(status().isBadRequest)
    api.list(t.owner.token, t.workspaceId, "?size=0").andExpect(status().isBadRequest)
    api.list(t.owner.token, t.workspaceId, "?page=-1").andExpect(status().isBadRequest)
    api.list(t.owner.token, t.workspaceId, "?status=BOGUS").andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-11 archiving is idempotent, keeps the row and the status filters work`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId, "Ann")
    api.createId(t.owner.token, t.workspaceId, t.customerId, "Bob")
    api.archive(t.owner.token, t.workspaceId, id).andExpect(status().isNoContent)
    val first =
      api
        .get(t.owner.token, t.workspaceId, id)
        .andReturn()
        .response.contentAsString
    api.archive(t.owner.token, t.workspaceId, id).andExpect(status().isNoContent)
    val second =
      api
        .get(t.owner.token, t.workspaceId, id)
        .andReturn()
        .response.contentAsString
    assertEquals(api.json.readTree(first)["updatedAt"], api.json.readTree(second)["updatedAt"])

    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(1))
    api
      .list(t.owner.token, t.workspaceId, "?status=ARCHIVED")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].status").value("ARCHIVED"))
    api.list(t.owner.token, t.workspaceId, "?status=ALL").andExpect(jsonPath("$.total").value(2))
    api
      .list(t.owner.token, t.workspaceId, "?status=ALL&customerId=${t.customerId}")
      .andExpect(jsonPath("$.total").value(2))
  }

  @Test
  fun `TC-12 an unknown workspace is 404 and a malformed id is 400`() {
    val t = team()
    api.create(t.owner.token, UUID.randomUUID(), body(t)).andExpect(status().isNotFound)
    api.list(t.owner.token, "not-a-uuid").andExpect(status().isBadRequest)
    api.get(t.owner.token, t.workspaceId, "not-a-uuid").andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-14 archiving a customer leaves its contacts readable, listed and editable`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, t.customerId, "Ann")
    customers.archive(t.owner.token, t.workspaceId, t.customerId).andExpect(status().isNoContent)

    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.status").value("ACTIVE"))
    api
      .list(t.owner.token, t.workspaceId, "?customerId=${t.customerId}")
      .andExpect(jsonPath("$.total").value(1))
    api
      .update(t.owner.token, t.workspaceId, id, body(t, "Ann Renamed"))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.name").value("Ann Renamed"))
    api.archive(t.owner.token, t.workspaceId, id).andExpect(status().isNoContent)
  }
}
