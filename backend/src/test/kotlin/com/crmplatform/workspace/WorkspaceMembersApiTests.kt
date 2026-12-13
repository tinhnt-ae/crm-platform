package com.crmplatform.workspace

import com.crmplatform.IntegrationTest
import com.crmplatform.workspace.domain.Role
import com.crmplatform.workspace.infrastructure.WorkspaceMemberRepository
import org.junit.jupiter.api.Test
import org.springframework.beans.factory.annotation.Autowired
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc
import org.springframework.jdbc.core.JdbcTemplate
import org.springframework.test.web.servlet.MockMvc
import org.springframework.test.web.servlet.ResultActions
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath
import org.springframework.test.web.servlet.result.MockMvcResultMatchers.status
import java.util.UUID
import kotlin.test.assertEquals
import kotlin.test.assertNull

private const val EMAIL_TOO_LONG = 250

/** Members API: the role matrix, last-Owner rule, isolation and input handling (TC-nn from the Task Definition). */
@IntegrationTest
@AutoConfigureMockMvc
class WorkspaceMembersApiTests(
  @Autowired mvc: MockMvc,
  @Autowired private val memberRows: WorkspaceMemberRepository,
  @Autowired private val jdbc: JdbcTemplate,
) {
  private val api = WorkspaceClient(mvc)

  /** One workspace with a user in every role, built through the real endpoints. */
  private inner class Team {
    val owner = api.newUser()
    val admin = api.newUser()
    val sales = api.newUser()
    val support = api.newUser()
    val viewer = api.newUser()
    val id: UUID = api.createId(owner.token, "Team")
    val ws = id.toString()

    init {
      api.join(owner, id, admin, "ADMIN")
      api.join(owner, id, sales, "SALES")
      api.join(owner, id, support, "SUPPORT")
      api.join(owner, id, viewer, "VIEWER")
    }

    fun roleOf(user: TestUser) = memberRows.findByWorkspaceIdAndUserId(id, user.id)?.role
  }

  private fun unknownEmail() = "nobody-${UUID.randomUUID()}@example.com"

  private fun add(
    caller: TestUser,
    team: Team,
    email: String,
    role: String,
  ) = api.addMember(caller.token, team.ws, mapOf("email" to email, "role" to role))

  private fun error(
    result: ResultActions,
    status: Int,
    code: String,
  ) = result.andExpect(status().`is`(status)).andExpect(jsonPath("$.error").value(code))

  private fun rows(result: ResultActions) = api.json.readTree(result.andReturn().response.contentAsString)

  @Test
  fun `TC-01 Owner lists every member with full permissions on others and a leave on self`() {
    val t = Team()
    val list = rows(api.members(t.owner.token, t.ws).andExpect(status().isOk))
    assertEquals(5, list.size())
    list.forEach {
      val self = it["userId"].asString() == t.owner.id.toString()
      assertEquals(true, it["permissions"]["canChangeRole"].asBoolean())
      assertEquals(true, it["permissions"]["canRemove"].asBoolean())
      assertEquals(5, it["permissions"]["assignableRoles"].size(), "self=$self")
    }
    assertEquals(t.owner.email, list[0]["email"].asString())
    assertEquals("OWNER", list[0]["role"].asString())
  }

  @Test
  fun `AC-02 every caller role sees the permission matrix the policy defines`() {
    val t = Team()
    val callers = listOf(t.admin, t.sales, t.support, t.viewer)
    callers.forEach { caller ->
      val list = rows(api.members(caller.token, t.ws).andExpect(status().isOk))
      list.forEach {
        val role = it["role"].asString()
        val self = it["userId"].asString() == caller.id.toString()
        val manageable = caller === t.admin && role in setOf("SALES", "SUPPORT", "VIEWER")
        assertEquals(manageable, it["permissions"]["canChangeRole"].asBoolean(), "change on $role")
        assertEquals(manageable || self, it["permissions"]["canRemove"].asBoolean(), "remove on $role")
        assertEquals(if (manageable) 3 else 0, it["permissions"]["assignableRoles"].size())
      }
    }
  }

  @Test
  fun `TC-02 Admin adds a user whose padded mixed-case email matches the stored one`() {
    val t = Team()
    val newcomer = api.newUser()
    api
      .addMember(t.admin.token, t.ws, mapOf("email" to "  ${newcomer.email.uppercase()} ", "role" to "SUPPORT"))
      .andExpect(status().isCreated)
      .andExpect(jsonPath("$.email").value(newcomer.email))
      .andExpect(jsonPath("$.role").value("SUPPORT"))
      .andExpect(jsonPath("$.permissions.canRemove").value(true))
    assertEquals(Role.SUPPORT, t.roleOf(newcomer))
  }

  @Test
  fun `TC-03 Owner promotes Sales to Admin and later demotes that Admin to Viewer`() {
    val t = Team()
    api
      .changeRole(t.owner.token, t.ws, t.sales.id.toString(), "ADMIN")
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.role").value("ADMIN"))
    assertEquals(Role.ADMIN, t.roleOf(t.sales))
    api.changeRole(t.owner.token, t.ws, t.sales.id.toString(), "VIEWER").andExpect(status().isOk)
    assertEquals(Role.VIEWER, t.roleOf(t.sales))
  }

  @Test
  fun `TC-03 Owner may promote another member to Owner`() {
    val t = Team()
    api.changeRole(t.owner.token, t.ws, t.admin.id.toString(), "OWNER").andExpect(status().isOk)
    assertEquals(Role.OWNER, t.roleOf(t.admin))
  }

  @Test
  fun `AC-05 setting the role a member already has is a no-op that succeeds`() {
    val t = Team()
    api
      .changeRole(t.admin.token, t.ws, t.sales.id.toString(), "SALES")
      .andExpect(status().isOk)
      .andExpect(jsonPath("$.role").value("SALES"))
  }

  @Test
  fun `TC-04 a member who leaves no longer sees the workspace and gets 404 next time`() {
    val t = Team()
    api.removeMember(t.sales.token, t.ws, t.sales.id.toString()).andExpect(status().isNoContent)
    assertNull(t.roleOf(t.sales))
    api.list(t.sales.token).andExpect(jsonPath("$.length()").value(0))
    error(api.get(t.sales.token, t.ws), 404, "not_found")
    error(api.members(t.sales.token, t.ws), 404, "not_found")
  }

  @Test
  fun `TC-05 Admin cannot add, change, remove or grant Admin or Owner`() {
    val t = Team()
    val extra = api.newUser()
    val admin = t.admin.token
    error(api.addMember(admin, t.ws, mapOf("email" to extra.email, "role" to "ADMIN")), 403, "forbidden")
    error(api.addMember(admin, t.ws, mapOf("email" to extra.email, "role" to "OWNER")), 403, "forbidden")
    error(api.changeRole(admin, t.ws, t.sales.id.toString(), "ADMIN"), 403, "forbidden")
    error(api.changeRole(admin, t.ws, t.sales.id.toString(), "OWNER"), 403, "forbidden")
    error(api.changeRole(admin, t.ws, t.owner.id.toString(), "VIEWER"), 403, "forbidden")
    error(api.changeRole(admin, t.ws, t.admin.id.toString(), "VIEWER"), 403, "forbidden")
    error(api.removeMember(admin, t.ws, t.owner.id.toString()), 403, "forbidden")
    assertEquals(Role.OWNER, t.roleOf(t.owner))
    assertEquals(Role.SALES, t.roleOf(t.sales))
    assertEquals(Role.ADMIN, t.roleOf(t.admin))
    assertNull(t.roleOf(extra))
  }

  @Test
  fun `TC-05 Admin manages Sales, Support and Viewer`() {
    val t = Team()
    api.changeRole(t.admin.token, t.ws, t.viewer.id.toString(), "SUPPORT").andExpect(status().isOk)
    api.removeMember(t.admin.token, t.ws, t.support.id.toString()).andExpect(status().isNoContent)
    assertEquals(Role.SUPPORT, t.roleOf(t.viewer))
    assertNull(t.roleOf(t.support))
  }

  @Test
  fun `TC-06 Sales, Support and Viewer get 403 on every change to another member, before any lookup`() {
    val t = Team()
    val extra = api.newUser()
    val unknown = UUID.randomUUID().toString()
    listOf(t.sales, t.support, t.viewer).forEach { caller ->
      error(add(caller, t, extra.email, "VIEWER"), 403, "forbidden")
      error(api.changeRole(caller.token, t.ws, t.viewer.id.toString(), "ADMIN"), 403, "forbidden")
      error(api.changeRole(caller.token, t.ws, unknown, "VIEWER"), 403, "forbidden")
      error(api.removeMember(caller.token, t.ws, t.admin.id.toString()), 403, "forbidden")
      error(api.removeMember(caller.token, t.ws, unknown), 403, "forbidden")
    }
    assertNull(t.roleOf(extra))
    assertEquals(5, memberRows.findByWorkspaceIdOrderByCreatedAtAscUserIdAsc(t.id).size)
  }

  @Test
  fun `TC-07 an unknown email is 404 user_not_found and nothing is created`() {
    val t = Team()
    error(
      add(t.owner, t, unknownEmail(), "VIEWER"),
      404,
      "user_not_found",
    )
    assertEquals(5, memberRows.findByWorkspaceIdOrderByCreatedAtAscUserIdAsc(t.id).size)
  }

  @Test
  fun `TC-08 an existing member is 409 already_member and keeps their role`() {
    val t = Team()
    error(add(t.owner, t, t.sales.email, "ADMIN"), 409, "already_member")
    assertEquals(Role.SALES, t.roleOf(t.sales))
  }

  @Test
  fun `TC-09 a disabled user looks exactly like an unknown one`() {
    val t = Team()
    val disabled = api.newUser()
    jdbc.update("update users set enabled = false where id = ?", disabled.id)
    val unknown = add(t.owner, t, unknownEmail(), "VIEWER")
    val body = unknown.andReturn().response.contentAsString
    api
      .addMember(t.owner.token, t.ws, mapOf("email" to disabled.email, "role" to "VIEWER"))
      .andExpect(status().isNotFound)
      .andExpect(jsonPath("$.error").value("user_not_found"))
      .andExpect(jsonPath("$.message").value(api.json.readTree(body)["message"].asString()))
    assertNull(t.roleOf(disabled))
  }

  @Test
  fun `TC-10 the only Owner cannot leave, demote themselves, or be changed into a non-Owner`() {
    val t = Team()
    val me = t.owner.id.toString()
    error(api.removeMember(t.owner.token, t.ws, me), 409, "last_owner")
    error(api.changeRole(t.owner.token, t.ws, me, "ADMIN"), 409, "last_owner")
    assertEquals(Role.OWNER, t.roleOf(t.owner))
    assertEquals(1, memberRows.countByWorkspaceIdAndRole(t.id, Role.OWNER))
  }

  @Test
  fun `TC-11 with two Owners either may demote the other or leave`() {
    val t = Team()
    api.changeRole(t.owner.token, t.ws, t.admin.id.toString(), "OWNER").andExpect(status().isOk)
    api.changeRole(t.admin.token, t.ws, t.owner.id.toString(), "VIEWER").andExpect(status().isOk)
    api.removeMember(t.admin.token, t.ws, t.admin.id.toString()).andExpect(status().isConflict)
    api.changeRole(t.admin.token, t.ws, t.owner.id.toString(), "OWNER").andExpect(status().isOk)
    api.removeMember(t.admin.token, t.ws, t.admin.id.toString()).andExpect(status().isNoContent)
    assertEquals(1, memberRows.countByWorkspaceIdAndRole(t.id, Role.OWNER))
  }

  @Test
  fun `TC-13 a demoted Admin cannot rename afterwards`() {
    val t = Team()
    api.rename(t.admin.token, t.ws, "By Admin").andExpect(status().isOk)
    api.changeRole(t.owner.token, t.ws, t.admin.id.toString(), "SALES").andExpect(status().isOk)
    error(api.rename(t.admin.token, t.ws, "Too Late"), 403, "forbidden")
    api.get(t.owner.token, t.ws).andExpect(jsonPath("$.name").value("By Admin"))
  }

  @Test
  fun `AC-06 a target that is not a member is 404 member not found and another workspace is untouched`() {
    val t = Team()
    val other = Team()
    error(api.changeRole(t.owner.token, t.ws, other.sales.id.toString(), "VIEWER"), 404, "not_found")
    error(api.removeMember(t.owner.token, t.ws, other.sales.id.toString()), 404, "not_found")
    error(api.removeMember(t.admin.token, t.ws, UUID.randomUUID().toString()), 404, "not_found")
    assertEquals(Role.SALES, other.roleOf(other.sales))
  }

  @Test
  fun `TC-14 outsider and unknown workspace get byte-identical 404s on every endpoint`() {
    val t = Team()
    val outsider = api.newUser()
    val target = t.sales.id.toString()
    val unknown = UUID.randomUUID().toString()
    val calls: List<(String) -> ResultActions> =
      listOf(
        { ws -> api.members(outsider.token, ws) },
        { ws -> api.addMember(outsider.token, ws, mapOf("email" to t.sales.email, "role" to "VIEWER")) },
        { ws -> api.changeRole(outsider.token, ws, target, "VIEWER") },
        { ws -> api.removeMember(outsider.token, ws, target) },
      )
    calls.forEach { call ->
      val real =
        call(t.ws)
          .andExpect(status().isNotFound)
          .andReturn()
          .response.contentAsString
      val missing =
        call(unknown)
          .andExpect(status().isNotFound)
          .andReturn()
          .response.contentAsString
      assertEquals(missing, real)
    }
    assertEquals(Role.SALES, t.roleOf(t.sales))
  }

  @Test
  fun `TC-15 malformed ids are 400 and a missing token is 401 on every endpoint`() {
    val t = Team()
    val target = t.sales.id.toString()
    error(api.members(t.owner.token, "not-a-uuid"), 400, "validation_failed")
    error(api.changeRole(t.owner.token, t.ws, "not-a-uuid", "VIEWER"), 400, "validation_failed")
    error(api.removeMember(t.owner.token, t.ws, "not-a-uuid"), 400, "validation_failed")
    api.members(null, t.ws).andExpect(status().isUnauthorized)
    api.addMember(null, t.ws, mapOf("email" to "a@b.co", "role" to "VIEWER")).andExpect(status().isUnauthorized)
    api.changeRole(null, t.ws, target, "VIEWER").andExpect(status().isUnauthorized)
    api.removeMember(null, t.ws, target).andExpect(status().isUnauthorized)
  }

  @Test
  fun `TC-16 invalid role, email or body is 400 validation_failed once the caller is authorized`() {
    val t = Team()
    val target = t.sales.id.toString()
    error(api.changeRoleRaw(t.owner.token, t.ws, target, """{"role":"GOD"}"""), 400, "validation_failed")
    error(api.changeRoleRaw(t.owner.token, t.ws, target, "{}"), 400, "validation_failed")
    error(api.changeRoleRaw(t.owner.token, t.ws, target, "not json"), 400, "validation_failed")
    error(add(t.owner, t, "not-an-email", "VIEWER"), 400, "validation_failed")
    error(add(t.owner, t, "   ", "VIEWER"), 400, "validation_failed")
    error(api.addMember(t.owner.token, t.ws, mapOf("email" to t.sales.email)), 400, "validation_failed")
    error(add(t.owner, t, t.sales.email, "GOD"), 400, "validation_failed")
    error(add(t.owner, t, "a".repeat(EMAIL_TOO_LONG) + "@b.co", "VIEWER"), 400, "validation_failed")
    error(add(t.viewer, t, "not-an-email", "VIEWER"), 403, "forbidden")
  }

  @Test
  fun `TC-16 an unknown role from a non-manager is 403 and from an outsider the same 404 as an unknown workspace`() {
    val t = Team()
    val outsider = api.newUser()
    val target = t.sales.id.toString()
    val bad = """{"role":"GOD"}"""
    error(api.changeRoleRaw(t.viewer.token, t.ws, target, bad), 403, "forbidden")
    error(api.changeRoleRaw(t.sales.token, t.ws, target, bad), 403, "forbidden")
    val real = api.changeRoleRaw(outsider.token, t.ws, target, bad).andExpect(status().isNotFound)
    val missing = api.changeRoleRaw(outsider.token, UUID.randomUUID().toString(), target, bad)
    assertEquals(missing.andReturn().response.contentAsString, real.andReturn().response.contentAsString)
    val add = mapOf("email" to t.sales.email, "role" to "GOD")
    error(api.addMember(t.viewer.token, t.ws, add), 403, "forbidden")
    api.addMember(outsider.token, t.ws, add).andExpect(status().isNotFound)
  }

  @Test
  fun `TC-17 existing rename rules are unchanged`() {
    val t = Team()
    listOf(t.sales, t.support, t.viewer).forEach { error(api.rename(it.token, t.ws, "X"), 403, "forbidden") }
    api.rename(t.owner.token, t.ws, "  Renamed  ").andExpect(jsonPath("$.name").value("Renamed"))
    error(api.rename(t.owner.token, t.ws, ""), 400, "validation_failed")
  }

  @Test
  fun `AC-01 the member list is ordered by join time and does not leak other workspaces`() {
    val t = Team()
    Team()
    val list = rows(api.members(t.viewer.token, t.ws).andExpect(status().isOk))
    val expected: List<String> = listOf(t.owner, t.admin, t.sales, t.support, t.viewer).map { it.id.toString() }
    val actual: List<String> = (0 until list.size()).map { list[it]["userId"].asString() }
    assertEquals(expected, actual)
  }
}
