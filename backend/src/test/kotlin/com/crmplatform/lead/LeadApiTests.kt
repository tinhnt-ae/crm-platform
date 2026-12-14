package com.crmplatform.lead

import com.crmplatform.IntegrationTest
import com.crmplatform.workspace.TestUser
import com.crmplatform.workspace.WorkspaceClient
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertNotEquals

/** Lead API: roles, validation, owner rules, filters, counts, paging and archiving (TC-01..TC-11, TC-13). */
@IntegrationTest
@AutoConfigureMockMvc
class LeadApiTests(
  @Autowired mvc: MockMvc,
) {
  private val workspaces = WorkspaceClient(mvc)
  private val api = LeadClient(mvc)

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

  private fun body(
    name: String = "Ann",
    vararg extra: Pair<String, String?>,
  ) = mapOf<String, String?>("name" to name, "source" to "WEBSITE") + extra

  private fun idOf(json: String) = api.json.readTree(json)["id"].asString()

  @Test
  fun `TC-01 a sales member creates a lead with defaults and everyone reads it`() {
    val t = team()
    val created =
      api
        .create(t.sales.token, t.workspaceId, body("  Ann  ", "email" to "Ann@Blue.COM", "phone" to " "))
        .andExpect(status().isCreated)
        .andExpect(jsonPath("$.name").value("Ann"))
        .andExpect(jsonPath("$.email").value("ann@blue.com"))
        .andExpect(jsonPath("$.phone").doesNotExist())
        .andExpect(jsonPath("$.status").value("NEW"))
        .andExpect(jsonPath("$.source").value("WEBSITE"))
        .andExpect(jsonPath("$.ownerId").doesNotExist())
        .andReturn()
        .response.contentAsString
    api.get(t.viewer.token, t.workspaceId, idOf(created)).andExpect(status().isOk)
    for (user in listOf(t.owner, t.admin, t.support)) {
      api.create(user.token, t.workspaceId, body("By role")).andExpect(status().isCreated)
    }
  }

  @Test
  fun `TC-04 a viewer is refused before input is validated, a non-member gets 404`() {
    val t = team()
    api.create(t.viewer.token, t.workspaceId, mapOf("email" to "bad")).andExpect(status().isForbidden)
    val outsider = workspaces.newUser()
    api.create(outsider.token, t.workspaceId, mapOf("email" to "bad")).andExpect(status().isNotFound)
    api.create(null, t.workspaceId, body()).andExpect(status().isUnauthorized)
  }

  @Test
  fun `TC-05 invalid input is a 400`() {
    val t = team()
    val bad =
      listOf(
        mapOf<String, String?>("source" to "WEBSITE"),
        mapOf<String, String?>("name" to " ", "source" to "WEBSITE"),
        mapOf<String, String?>("name" to "A"),
        mapOf<String, String?>("name" to "A", "source" to "Cold call"),
        mapOf<String, String?>("name" to "A", "source" to "WEBSITE", "status" to "WON"),
        body("A", "email" to "not-an-email"),
        body("A", "ownerId" to "not-a-uuid"),
      )
    bad.forEach { api.create(t.sales.token, t.workspaceId, it).andExpect(status().isBadRequest) }
  }

  @Test
  fun `TC-06 an owner must be a member of the workspace`() {
    val t = team()
    val outsider = workspaces.newUser()
    api
      .create(t.sales.token, t.workspaceId, body("A", "ownerId" to outsider.id.toString()))
      .andExpect(status().isNotFound)
    val lead = api.createId(t.sales.token, t.workspaceId, "B")
    api
      .update(t.sales.token, t.workspaceId, lead, body("B", "ownerId" to outsider.id.toString()))
      .andExpect(status().isNotFound)
    api
      .update(t.sales.token, t.workspaceId, lead, body("B", "ownerId" to t.support.id.toString()))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.ownerId").value(t.support.id.toString()))
      .andExpect(jsonPath("$.ownerEmail").value(t.support.email))
  }

  @Test
  fun `TC-02 owner can be assigned, filtered, and cleared`() {
    val t = team()
    val mine = api.createId(t.sales.token, t.workspaceId, "Mine", "ownerId" to t.sales.id.toString())
    api.createId(t.sales.token, t.workspaceId, "Nobody")
    api
      .list(t.viewer.token, t.workspaceId, "?ownerId=${t.sales.id}")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].name").value("Mine"))
    api.list(t.viewer.token, t.workspaceId, "?unassigned=true").andExpect(jsonPath("$.items[0].name").value("Nobody"))
    api
      .list(t.viewer.token, t.workspaceId, "?unassigned=true&ownerId=${t.sales.id}")
      .andExpect(status().isBadRequest)
    api
      .update(t.sales.token, t.workspaceId, mine, body("Mine"))
      .andExpect(jsonPath("$.ownerId").doesNotExist())
    api.list(t.viewer.token, t.workspaceId, "?unassigned=true").andExpect(jsonPath("$.total").value(2))
  }

  @Test
  fun `TC-03 filters combine, search is case-insensitive and counts ignore the status filter`() {
    val t = team()
    val c = t.sales.token
    api.createId(c, t.workspaceId, "Acme One", "source" to "REFERRAL", "status" to "QUALIFIED")
    api.createId(c, t.workspaceId, "Acme Two", "source" to "REFERRAL", "status" to "NEW")
    api.createId(c, t.workspaceId, "Acme Web", "source" to "WEBSITE", "status" to "QUALIFIED")
    api.createId(c, t.workspaceId, "Other", "source" to "REFERRAL", "status" to "LOST", "company" to "ACME Ltd")
    api
      .list(t.viewer.token, t.workspaceId, "?status=QUALIFIED&source=REFERRAL&search=acme")
      .andExpect(jsonPath("$.total").value(1))
      .andExpect(jsonPath("$.items[0].name").value("Acme One"))
      .andExpect(jsonPath("$.counts.new").value(1))
      .andExpect(jsonPath("$.counts.qualified").value(1))
      .andExpect(jsonPath("$.counts.lost").value(1))
      .andExpect(jsonPath("$.counts.contacted").value(0))
      .andExpect(jsonPath("$.counts.all").value(3))
    api.list(t.viewer.token, t.workspaceId, "?search=%25").andExpect(jsonPath("$.total").value(0))
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(4))
  }

  @Test
  fun `TC-08 paging and length boundaries`() {
    val t = team()
    api.list(t.viewer.token, t.workspaceId, "?size=0").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?size=101").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?page=-1").andExpect(status().isBadRequest)
    api.list(t.viewer.token, t.workspaceId, "?size=1").andExpect(status().isOk)
    api.list(t.viewer.token, t.workspaceId, "?size=100").andExpect(status().isOk)
    api.list(t.viewer.token, t.workspaceId, "?status=WON").andExpect(status().isBadRequest)
    api.create(t.sales.token, t.workspaceId, body("n".repeat(200))).andExpect(status().isCreated)
    api.create(t.sales.token, t.workspaceId, body("n".repeat(201))).andExpect(status().isBadRequest)
    api.create(t.sales.token, t.workspaceId, body("A", "notes" to "x".repeat(5000))).andExpect(status().isCreated)
    api.create(t.sales.token, t.workspaceId, body("A", "notes" to "x".repeat(5001))).andExpect(status().isBadRequest)
  }

  @Test
  fun `TC-09 a lost lead can be reopened and updates bump updated_at`() {
    val t = team()
    val created =
      api
        .create(t.sales.token, t.workspaceId, body("A", "status" to "LOST"))
        .andReturn()
        .response.contentAsString
    val before = api.json.readTree(created)["updatedAt"].asString()
    val updated =
      api
        .update(t.support.token, t.workspaceId, idOf(created), body("A2", "status" to "NEW"))
        .andExpect(status().isOk)
        .andExpect(jsonPath("$.status").value("NEW"))
        .andReturn()
        .response.contentAsString
    assertNotEquals(before, api.json.readTree(updated)["updatedAt"].asString())
    api.update(t.viewer.token, t.workspaceId, idOf(created), body()).andExpect(status().isForbidden)
    api.update(t.sales.token, t.workspaceId, UUID.randomUUID(), body()).andExpect(status().isNotFound)
  }

  @Test
  fun `TC-10 and TC-11 archive is idempotent, a viewer cannot archive, and hides the lead everywhere`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "Gone")
    api.archive(t.viewer.token, t.workspaceId, id).andExpect(status().isForbidden)
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(1))
    api.archive(t.sales.token, t.workspaceId, id).andExpect(status().isNoContent)
    api.archive(t.sales.token, t.workspaceId, id).andExpect(status().isNoContent)
    api.get(t.viewer.token, t.workspaceId, id).andExpect(status().isNotFound)
    api.update(t.sales.token, t.workspaceId, id, body()).andExpect(status().isNotFound)
    api
      .list(t.viewer.token, t.workspaceId)
      .andExpect(jsonPath("$.total").value(0))
      .andExpect(jsonPath("$.counts.all").value(0))
    api.archive(t.sales.token, t.workspaceId, UUID.randomUUID()).andExpect(status().isNotFound)
  }

  @Test
  fun `TC-13 leads have no plan limit`() {
    val t = team()
    repeat(101) { api.createId(t.sales.token, t.workspaceId, "Lead $it") }
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(101))
  }

  @Test
  fun `counts follow the owner filter, size defaults to 20 and a malformed id is a 400`() {
    val t = team()
    api.createId(t.sales.token, t.workspaceId, "Mine", "ownerId" to t.sales.id.toString(), "status" to "LOST")
    api.createId(t.sales.token, t.workspaceId, "Nobody")
    api
      .list(t.viewer.token, t.workspaceId, "?ownerId=${t.sales.id}")
      .andExpect(jsonPath("$.size").value(20))
      .andExpect(jsonPath("$.counts.lost").value(1))
      .andExpect(jsonPath("$.counts.new").value(0))
      .andExpect(jsonPath("$.counts.all").value(1))
    api
      .list(t.viewer.token, t.workspaceId, "?unassigned=true")
      .andExpect(jsonPath("$.counts.new").value(1))
      .andExpect(jsonPath("$.counts.all").value(1))
    api.get(t.viewer.token, t.workspaceId, "not-a-uuid").andExpect(status().isBadRequest)
  }

  @Test
  fun `a lead whose owner left the workspace stays listed and editable`() {
    val t = team()
    val id = api.createId(t.sales.token, t.workspaceId, "Orphan", "ownerId" to t.support.id.toString())
    workspaces
      .removeMember(t.owner.token, t.workspaceId.toString(), t.support.id.toString())
      .andExpect(status().isNoContent)
    api.list(t.viewer.token, t.workspaceId).andExpect(jsonPath("$.total").value(1))
    api
      .update(t.sales.token, t.workspaceId, id, body("Orphan", "ownerId" to t.support.id.toString()))
      .andExpect(status().isOk)
    api
      .update(t.sales.token, t.workspaceId, id, body("Orphan"))
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.ownerId").doesNotExist())
  }
}
