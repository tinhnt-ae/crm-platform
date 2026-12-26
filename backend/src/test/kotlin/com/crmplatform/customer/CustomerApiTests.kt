package com.crmplatform.customer

import com.crmplatform.IntegrationTest
import com.crmplatform.customer.domain.CustomerFields
import com.crmplatform.customer.domain.CustomerStore
import com.crmplatform.workspace.TestUser
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.text.Normalizer
import java.util.UUID
import kotlin.test.assertEquals

/** Customer API: roles (TC-01..03), validation (TC-06), limit boundaries (TC-07..09). */
@IntegrationTest
@AutoConfigureMockMvc
class CustomerApiTests(
  @Autowired mvc: MockMvc,
  @Autowired private val store: CustomerStore,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val api = CustomerClient(mvc)

  private class Team(
    val workspaceId: UUID,
    val owner: TestUser,
    val admin: TestUser,
    val sales: TestUser,
    val support: TestUser,
    val viewer: TestUser,
  )

  private fun team(): Team {
    val owner = workspaces.newUser()
    val id = workspaces.createId(owner.token, "Acme")
    val others =
      listOf("ADMIN", "SALES", "SUPPORT", "VIEWER").map { role ->
        workspaces.newUser().also { workspaces.join(owner, id, it, role) }
      }
    return Team(id, owner, others[0], others[1], others[2], others[3])
  }

  @Test
  fun `TC-01 a sales member creates, reads, lists and updates a customer`() {
    val t = team()
    val globex = mapOf("name" to "  Globex  ", "email" to "Ann@Globex.COM", "phone" to " ")
    val created =
      api
        .create(t.sales.token, t.workspaceId, globex)
        .andExpect(status().isCreated)
        .andExpect(jsonPath("$.name").value("Globex"))
        .andExpect(jsonPath("$.email").value("ann@globex.com"))
        .andExpect(jsonPath("$.phone").doesNotExist())
        .andExpect(jsonPath("$.status").value("ACTIVE"))
        .andExpect(jsonPath("$.workspaceId").value(t.workspaceId.toString()))
        .andReturn()
        .response.contentAsString
    val id = api.json.readTree(created)["id"].asString()

    api.get(t.viewer.token, t.workspaceId, id).andExpect(status().isOk).andExpect(jsonPath("$.name").value("Globex"))
    api
      .list(t.viewer.token, t.workspaceId)
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].id").value(id))

    api
      .update(t.support.token, t.workspaceId, id, mapOf("name" to "Globex Corp", "phone" to "555-0100"))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.name").value("Globex Corp"))
      .andExpect(jsonPath("$.phone").value("555-0100"))
      .andExpect(jsonPath("$.email").doesNotExist())
  }

  @Test
  fun `TC-02 archiving hides a customer from the default list and keeps it under the archived filter`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, "Initech")
    api.archive(t.owner.token, t.workspaceId, id).andExpect(status().isNoContent)
    api.archive(t.owner.token, t.workspaceId, id).andExpect(status().isNoContent)

    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(0))
    api
      .list(t.owner.token, t.workspaceId, "?status=ARCHIVED")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].status").value("ARCHIVED"))
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.status").value("ARCHIVED"))
  }

  @Test
  fun `TC-03 a viewer can read but not create, update or archive`() {
    val t = team()
    val id = api.createId(t.owner.token, t.workspaceId, "Hooli")
    api.create(t.viewer.token, t.workspaceId, mapOf("name" to "X")).andExpect(status().isForbidden)
    api.update(t.viewer.token, t.workspaceId, id, mapOf("name" to "X")).andExpect(status().isForbidden)
    api.archive(t.viewer.token, t.workspaceId, id).andExpect(status().isForbidden)
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.name").value("Hooli"))
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(1))
  }

  @Test
  fun `TC-03 owner, admin, sales and support may all write`() {
    val t = team()
    listOf(t.owner, t.admin, t.sales, t.support).forEach { api.createId(it.token, t.workspaceId, "By ${it.email}") }
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(4))
  }

  @Test
  fun `unauthenticated callers get 401`() {
    val t = team()
    api.list(null, t.workspaceId).andExpect(status().isUnauthorized)
    api.create(null, t.workspaceId, mapOf("name" to "X")).andExpect(status().isUnauthorized)
  }

  @Test
  fun `TC-06 invalid input is rejected with 400 and nothing is stored`() {
    val t = team()
    val bad =
      listOf(
        emptyMap(),
        mapOf("name" to "   "),
        mapOf("name" to "x".repeat(201)),
        mapOf("name" to "Ok", "email" to "not-an-email"),
        mapOf("name" to "Ok", "phone" to "1".repeat(51)),
      )
    bad.forEach { api.create(t.owner.token, t.workspaceId, it).andExpect(status().isBadRequest) }
    api.list(t.owner.token, t.workspaceId).andExpect(jsonPath("$.total").value(0))

    val id = api.createId(t.owner.token, t.workspaceId, "Keep")
    api.update(t.owner.token, t.workspaceId, id, mapOf("name" to "")).andExpect(status().isBadRequest)
    api.get(t.owner.token, t.workspaceId, id).andExpect(jsonPath("$.name").value("Keep"))
  }

  @Test
  fun `paging parameters are validated and applied`() {
    val t = team()
    listOf("Carol", "Alice", "Bob").forEach { api.createId(t.owner.token, t.workspaceId, it) }
    api
      .list(t.owner.token, t.workspaceId, "?page=0&size=2")
      .andExpect(jsonPath("$.items.length()").value(2))
      .andExpect(jsonPath("$.items[0].name").value("Alice"))
      .andExpect(jsonPath("$.total").value(3))
    api
      .list(t.owner.token, t.workspaceId, "?page=1&size=2")
      .andExpect(jsonPath("$.items.length()").value(1))
      .andExpect(jsonPath("$.items[0].name").value("Carol"))
    api.list(t.owner.token, t.workspaceId, "?size=0").andExpect(status().isBadRequest)
    api.list(t.owner.token, t.workspaceId, "?size=101").andExpect(status().isBadRequest)
    api.list(t.owner.token, t.workspaceId, "?page=-1").andExpect(status().isBadRequest)
    api.list(t.owner.token, t.workspaceId, "?status=BOGUS").andExpect(status().isBadRequest)
  }

  private fun fill(
    workspaceId: UUID,
    count: Int,
  ) = repeat(count) { store.insert(workspaceId, CustomerFields("Seed $it", null, null, null, null)) }

  @Test
  fun `TC-07 the 100th customer is accepted and the 101st is rejected with 409`() {
    val t = team()
    fill(t.workspaceId, 99)
    api.create(t.sales.token, t.workspaceId, mapOf("name" to "Number 100")).andExpect(status().isCreated)
    api
      .create(t.sales.token, t.workspaceId, mapOf("name" to "Number 101"))
      .andExpect(status().isConflict)
      .andExpect(jsonPath("$.error").value("customer_limit_reached"))
    assertEquals(100, store.countActive(t.workspaceId))
  }

  @Test
  fun `TC-09 archiving at the limit frees a slot`() {
    val t = team()
    fill(t.workspaceId, 99)
    val last = api.createId(t.owner.token, t.workspaceId, "Number 100")
    api.create(t.owner.token, t.workspaceId, mapOf("name" to "Over")).andExpect(status().isConflict)
    api.archive(t.owner.token, t.workspaceId, last).andExpect(status().isNoContent)
    api.create(t.owner.token, t.workspaceId, mapOf("name" to "Fits now")).andExpect(status().isCreated)
    assertEquals(100, store.countActive(t.workspaceId))
  }

  @Test
  fun `the limit is per workspace`() {
    val full = team()
    val other = team()
    fill(full.workspaceId, 100)
    api.create(full.owner.token, full.workspaceId, mapOf("name" to "Over")).andExpect(status().isConflict)
    api.create(other.owner.token, other.workspaceId, mapOf("name" to "Fine")).andExpect(status().isCreated)
  }

  @Test
  fun `q searches name, email, phone and company, ignoring case, with literal wildcards`() {
    val owner = workspaces.newUser()
    val ws = workspaces.createId(owner.token, "Search")
    val rows =
      listOf(
        mapOf("name" to "Mai Tran", "email" to "mai@example.com"),
        mapOf("name" to "Lan", "phone" to "+84 90 123 4567"),
        mapOf("name" to "Huy", "company" to "Paper_Works 100%"),
        mapOf("name" to "Bao", "company" to "PaperXWorks"),
      )
    rows.forEach { api.create(owner.token, ws, it).andExpect(status().isCreated) }

    fun total(q: String) = api.list(owner.token, ws, "?q=$q").andExpect(status().isOk)

    total("TRAN").andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].name").value("Mai Tran"))
    total("EXAMPLE.COM").andExpect(jsonPath("$.total").value(1))
    total("123").andExpect(jsonPath("$.items[0].name").value("Lan"))
    total("paper").andExpect(jsonPath("$.total").value(2))
    total("paper_").andExpect(jsonPath("$.total").value(1)).andExpect(jsonPath("$.items[0].name").value("Huy"))
    // The request builder percent-encodes the template, so these arrive as typed.
    total("r%W").andExpect(jsonPath("$.total").value(0))
    total("0%").andExpect(jsonPath("$.total").value(1))
    total("  ").andExpect(jsonPath("$.total").value(4))
    api.list(owner.token, ws, "?q=" + "x".repeat(101)).andExpect(status().isBadRequest)
  }

  @Test
  fun `the search ignores Vietnamese accents, in the text and in the records`() {
    val t = team()
    listOf("Nguyễn Thị Ánh", "ĐẶNG Văn Đức", "Tran Van Nam").forEach {
      api.create(t.owner.token, t.workspaceId, mapOf("name" to it)).andExpect(status().isCreated)
    }

    fun finds(
      q: String,
      name: String,
    ) = api
      .list(t.owner.token, t.workspaceId, "?q=$q")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].name").value(name))

    finds("nguyen", "Nguyễn Thị Ánh")
    finds("NGUYỄN", "Nguyễn Thị Ánh")
    finds("thi anh", "Nguyễn Thị Ánh")
    finds("dang", "ĐẶNG Văn Đức")
    finds("đặng", "ĐẶNG Văn Đức")
    finds("duc", "ĐẶNG Văn Đức")
    finds("trần", "Tran Van Nam")
    // Typed as letters followed by separate accent marks, as some keyboards and files do.
    finds(Normalizer.normalize("nguyễn", Normalizer.Form.NFD), "Nguyễn Thị Ánh")
  }
}
